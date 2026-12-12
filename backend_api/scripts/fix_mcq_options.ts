import 'dotenv/config';
import dbPool from '../src/config/database';

interface RawCandidateRow {
  id: number;
  question_type: string;
  content: string;
  option_count: number;
  single_option_id: number | null;
  single_option_text: string | null;
}

interface ParsedMcq {
  stem: string;
  options: { letter: string; text: string; orderIndex: number }[];
}

/**
 * Tách phần đề bài và các lựa chọn A/B/C/D (hoặc A/B/C) đang bị gộp chung trong `content`.
 */
function parseInlineMcqContent(rawContent: string): ParsedMcq | null {
  const normalized = rawContent.replace(/\r\n/g, '\n').trim();
  const lines = normalized.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 4) return null;

  const optionRegex = /^([A-D])[.)]\s+(.+)$/i;
  const firstOptionIdx = lines.findIndex((line) => optionRegex.test(line));
  if (firstOptionIdx <= 0) return null;

  const optionLines = lines.slice(firstOptionIdx);
  const parsedOptions: { letter: string; text: string; orderIndex: number }[] = [];

  for (let i = 0; i < optionLines.length; i++) {
    const match = optionLines[i].match(optionRegex);
    if (!match) {
      // Nếu giữa các dòng A..D có dòng text không khớp, bỏ qua để tránh cắt nhầm dữ liệu
      return null;
    }
    parsedOptions.push({
      letter: match[1].toUpperCase(),
      text: match[2].trim(),
      orderIndex: i + 1,
    });
  }

  // Đảm bảo bắt đầu từ A và có ít nhất 3 lựa chọn (A, B, C...)
  if (parsedOptions.length < 3 || parsedOptions[0].letter !== 'A') {
    return null;
  }

  const stem = lines.slice(0, firstOptionIdx).join('\n').trim();
  if (!stem) return null;

  return { stem, options: parsedOptions };
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');
  console.log(`[fix_mcq_options] Starting${isDryRun ? ' (DRY RUN)' : ''}...`);

  const { rows } = await dbPool.query<RawCandidateRow>(`
    SELECT
      q.id,
      q.question_type,
      q.content,
      COUNT(o.id)::int AS option_count,
      MAX(o.id) AS single_option_id,
      MAX(o.option_text) AS single_option_text
    FROM exam_management.question_bank q
    LEFT JOIN exam_management.question_options o ON o.question_id = q.id
    WHERE q.question_type <> 'GROUP'
      AND q.content ~* '(^|\\n)\\s*A[.)]\\s+'
      AND q.content ~* '\\n\\s*B[.)]\\s+'
    GROUP BY q.id, q.question_type, q.content
    HAVING COUNT(o.id) <= 1
    ORDER BY q.id ASC
  `);

  console.log(`[fix_mcq_options] Found ${rows.length} candidate questions.`);

  let updatedCount = 0;
  let skippedCount = 0;

  for (const row of rows) {
    const parsed = parseInlineMcqContent(row.content);
    if (!parsed) {
      skippedCount++;
      console.log(`  - Skip #${row.id}: could not safely parse inline options.`);
      continue;
    }

    const answerLetter = (row.single_option_text || '').trim().toUpperCase().replace(/[.)]$/, '');
    const hasMatchingAnswer = parsed.options.some((opt) => opt.letter === answerLetter);

    if (!hasMatchingAnswer) {
      skippedCount++;
      console.log(
        `  - Skip #${row.id}: existing option "${row.single_option_text}" does not match A-${parsed.options[parsed.options.length - 1].letter}.`,
      );
      continue;
    }

    if (isDryRun) {
      updatedCount++;
      console.log(
        `  - [DRY RUN] Would fix #${row.id} (${row.question_type} -> MULTIPLE_CHOICE), correct="${answerLetter}", options=${parsed.options.length}`,
      );
      continue;
    }

    const client = await dbPool.connect();
    try {
      await client.query('BEGIN');

      await client.query(
        `UPDATE exam_management.question_bank
         SET content = $1,
             question_type = 'MULTIPLE_CHOICE'
         WHERE id = $2`,
        [parsed.stem, row.id],
      );

      await client.query(
        `DELETE FROM exam_management.question_options WHERE question_id = $1`,
        [row.id],
      );

      for (const opt of parsed.options) {
        await client.query(
          `INSERT INTO exam_management.question_options
             (question_id, option_text, is_correct, order_index)
           VALUES ($1, $2, $3, $4)`,
          [row.id, opt.text, opt.letter === answerLetter, opt.orderIndex],
        );
      }

      await client.query('COMMIT');
      updatedCount++;
      console.log(`  - Fixed #${row.id} (correct="${answerLetter}", ${parsed.options.length} options).`);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`  - Error fixing #${row.id}:`, err);
    } finally {
      client.release();
    }
  }

  console.log(`[fix_mcq_options] Done. Updated: ${updatedCount}, Skipped: ${skippedCount}.`);
  await dbPool.end();
}

main().catch((err) => {
  console.error('[fix_mcq_options] Fatal error:', err);
  process.exit(1);
});
