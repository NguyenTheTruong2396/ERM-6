import { AiModel } from './ai.model';
import {
  StudyPlanResponseDto,
  UserWeaknessDto,
  PronunciationCoachInputDto,
  PronunciationFeedbackDto,
  WritingCheckInputDto,
  WritingCheckResultDto,
  OllamaChatResponseDto,
  WeakKnowledgeInput,
  ExerciseHintInputDto,
  ExerciseHintResultDto,
} from './ai.dto';

function safeParseRoadmapJson(rawText: string): Record<string, unknown> {
  try {
    // Lọc bỏ thẻ <think> nếu còn sót và trích xuất khối {...}
    const cleaned = rawText
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/```json|```/gi, '')
      .trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end === -1) return {};

    // Xóa dấu phẩy thừa trước dấu } hoặc ] (trailing comma)
    const jsonStr = cleaned
      .slice(start, end + 1)
      .replace(/,\s*([}\]])/g, '$1');

    return JSON.parse(jsonStr);
  } catch (err) {
    console.error(
      '[AiService] JSON parse fallback triggered:',
      err instanceof Error ? err.message : err,
    );
    return {}; // Trả về object rỗng để vẫn lưu điểm thi bình thường thay vì lỗi 500
  }
}

export class AiService {
  private static readonly OLLAMA_URL = `${process.env.OLLAMA_BASE_URL || 'http://localhost:11434'}/api/chat`;
  private static readonly MODEL_NAME = process.env.OLLAMA_MODEL || 'qwen3:4b';
  private static readonly TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 30000);

  static async buildStudyPlanForUser(userId: number): Promise<{
    weaknessesCount: number;
    plan: StudyPlanResponseDto;
  }> {
    const weaknesses = await AiModel.findWeaknessesByUserId(userId);

    if (weaknesses.length === 0) {
      return {
        weaknessesCount: 0,
        plan: {
          summary: 'Bạn đang nắm vững các kiến thức đã học. Hãy tiếp tục luyện tập các bài nâng cao hoặc chuyển sang Unit tiếp theo.',
          weak_areas: [],
          recommended_skills: ['READING', 'LISTENING'],
        },
      };
    }

    const plan = await this.callQwenTutor(weaknesses);
    return {
      weaknessesCount: weaknesses.length,
      plan,
    };
  }

  private static async callQwenTutor(weaknesses: UserWeaknessDto[]): Promise<StudyPlanResponseDto> {
    const systemPrompt = `Bạn là gia sư tiếng Anh lớp 6 (sách Global Success).
Nhiệm vụ của bạn là phân tích dữ liệu điểm yếu của học sinh và đưa ra lời khuyên ngắn gọn, dễ hiểu bằng tiếng Việt.
BẮT BUỘC trả về đúng định dạng JSON, không thêm bất kỳ văn bản giải thích nào bên ngoài JSON.`;

    const userPrompt = `Dữ liệu các đơn vị kiến thức (Knowledge Components) học sinh đang có điểm thành thạo thấp (mastery_score < 0.7):
${JSON.stringify(weaknesses, null, 2)}

Trả về JSON theo đúng cấu trúc sau:
{
  "summary": "Nhận xét tổng quan 1-2 câu về tình hình học tập hiện tại",
  "weak_areas": [
    {
      "unit_id": số nguyên unit_id từ dữ liệu đầu vào,
      "code": "mã code từ dữ liệu đầu vào",
      "category": "tên kỹ năng (category) từ dữ liệu đầu vào",
      "advice": "Mẹo ghi nhớ kiến thức hoặc cách khắc phục lỗi sai trong 1 câu ngắn gọn"
    }
  ],
  "recommended_skills": ["Tối đa 2 kỹ năng (category) cần ưu tiên luyện tập ngay"]
}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.TIMEOUT_MS);

    try {
      const response = await fetch(this.OLLAMA_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.MODEL_NAME,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          format: 'json',
          think: false,
          stream: false,
          options: {
            temperature: 0.2,
            num_ctx: 2048,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
      }

    const data = (await response.json()) as {
        message?: {
            content?: string;
        };
    };
      const rawContent: string = data.message?.content || '{}';
      const cleanJson = rawContent.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

      return JSON.parse(cleanJson) as StudyPlanResponseDto;
    } finally {
      clearTimeout(timeout);
    }
  }

  // ── Writing Check (Qwen AI chấm ngữ pháp bài viết) ─────────────────────

  static async evaluateWriting(input: WritingCheckInputDto): Promise<WritingCheckResultDto> {
    const systemPrompt = `Bạn là giáo viên tiếng Anh lớp 6 (sách Global Success).
Nhiệm vụ: chấm bài viết (writing) của học sinh, kiểm tra ngữ pháp, từ vựng và cấu trúc câu.
Tiêu chí chấm: đúng ngữ pháp, từ vựng phù hợp trình độ lớp 6, diễn đạt rõ ràng.
BẮT BUỘC trả về đúng định dạng JSON, không thêm bất kỳ văn bản nào bên ngoài JSON.`;

    const grammarHints = input.grammarContext.length > 0
      ? `Ngữ pháp trọng tâm bài này: ${input.grammarContext.join('; ')}`
      : 'Không có ngữ pháp trọng tâm cụ thể.';

    const userPrompt = `Bài học: "${input.lessonTitle}"
${grammarHints}

Đề bài: ${input.prompt}
Bài viết của học sinh:
"""
${input.content}
"""

Trả về JSON theo đúng cấu trúc sau:
{
  "score": <số nguyên 0-10>,
  "is_passed": <true nếu score >= 5, false nếu < 5>,
  "grammar_errors": [
    { "original": "câu/cụm sai", "correction": "câu/cụm đúng", "explanation_vi": "giải thích lỗi bằng tiếng Việt" }
  ],
  "vocabulary_suggestions": ["gợi ý từ vựng phù hợp trình độ lớp 6 (tối đa 3)"],
  "overall_feedback": "nhận xét tổng quan bằng tiếng Việt, khích lệ học sinh",
  "corrected_version": "bài viết hoàn chỉnh sau khi đã sửa hết lỗi"
}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.TIMEOUT_MS);

    try {
      const response = await fetch(this.OLLAMA_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.MODEL_NAME,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          format: 'json',
          think: false,
          stream: false,
          options: { temperature: 0.3, num_ctx: 2048 },
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as OllamaChatResponseDto;
      const rawContent = data.message?.content || '{}';
      const cleanJson = rawContent.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

      return JSON.parse(cleanJson) as WritingCheckResultDto;
    } finally {
      clearTimeout(timeout);
    }
  }

  static async explainPronunciationErrors(
    input: PronunciationCoachInputDto
  ): Promise<PronunciationFeedbackDto> {
    const systemPrompt = `Bạn là giáo viên dạy phát âm tiếng Anh lớp 6 (sách Global Success).
Nhiệm vụ của bạn là chỉ ra lỗi phát âm của học sinh và hướng dẫn cách đặt lưỡi, bật âm cuối bằng tiếng Việt thật ngắn gọn, dễ hiểu cho học sinh cấp 2.
BẮT BUỘC trả về đúng định dạng JSON, không thêm văn bản bên ngoài.`;

    const userPrompt = `Dữ liệu chấm phát âm của học sinh:
- Từ/câu mẫu: "${input.target_text}" (Phiên âm IPA: ${input.phonetic || 'không có'})
- Học sinh thực tế đọc thành: "${input.transcript || '(không nghe rõ)'}"
- Chi tiết từ đọc chưa chuẩn: ${JSON.stringify(input.wrong_words)}

Hãy trả về JSON theo đúng cấu trúc sau:
{
  "feedback": "1 câu nhận xét khích lệ và chỉ rõ lỗi sai chính",
  "tips": [
    "Mẹo sửa phát âm cụ thể cho từ bị sai (tối đa 2 mẹo ngắn gọn)"
  ]
}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.TIMEOUT_MS);

    try {
      const response = await fetch(this.OLLAMA_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.MODEL_NAME,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          format: 'json',
          think: false,
          stream: false,
          options: {
            temperature: 0.2,
            num_ctx: 1024, // Giảm context xuống 1024 vì prompt phát âm rất ngắn, giúp nhẹ VRAM tối đa
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.status}`);
      }

      const data = (await response.json()) as OllamaChatResponseDto;
      const rawContent = data.message?.content || '{}';
      const cleanJson = rawContent.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

      return JSON.parse(cleanJson) as PronunciationFeedbackDto;
    } finally {
      clearTimeout(timeout);
    }
  }

  static async generateLearningRoadmap(
  weakItems: WeakKnowledgeInput[],
): Promise<Record<string, any[]>> {
  if (weakItems.length === 0) return {};

  const prompt = `Bạn là gia sư tiếng Anh lớp 6 (Global Success).
Dựa trên kết quả làm bài thực tế của học sinh, hãy phân tích các đơn vị kiến thức (Knowledge Components) bị hổng dưới đây và tạo lộ trình ôn tập bằng tiếng Việt cho từng kcId:
${JSON.stringify(weakItems, null, 2)}

Trả về JSON object có key là chuỗi kcId và value là mảng các bước học tập (mỗi phần tử gồm: step, actionType, title, description, targetSkill, estimatedMinutes).`;

  const ollamaUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
  const modelName = process.env.OLLAMA_MODEL || 'qwen3:4b';


  if (!ollamaUrl || !modelName) {
    throw new Error('AI_CONFIG_MISSING');
  }

  const response = await fetch(`${ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: modelName,
      prompt,
      think: false,
      keep_alive: '60m',
      format: 'json',
      stream: false,
      options: { 
        num_predict: 4096,
        temperature: 0.2 
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`AI_SERVICE_ERROR_${response.status}`);
  }

const data = (await response.json()) as { response?: string };
return JSON.parse(data.response || '{}');
}

  static async generateExerciseHint(input: ExerciseHintInputDto): Promise<ExerciseHintResultDto> {
    const systemPrompt = `Bạn là gia sư tiếng Anh lớp 6 (sách Global Success).
Nhiệm vụ: Gợi ý kiến thức trọng tâm và cách làm từng bước bằng tiếng Việt thật ngắn gọn, dễ hiểu.
QUY TẮC BẮT BUỘC:
1. KHÔNG ĐƯỢC tiết lộ đáp án đúng trực tiếp.
2. Chỉ trả về đúng định dạng JSON, không thêm văn bản bên ngoài.`;

    const userPrompt = `Bài học: ${input.lessonTitle}
Bài số: ${input.activityNumber ?? 'N/A'} | Dạng bài: ${input.activityType || 'general'}
Yêu cầu đề bài: ${input.instruction}
${input.sampleQuestion ? `Nội dung câu mẫu: ${input.sampleQuestion}` : ''}
Ngữ pháp liên quan: ${input.grammarContext.length > 0 ? input.grammarContext.join(' | ') : 'Không có'}
Từ vựng liên quan: ${input.vocabContext.length > 0 ? input.vocabContext.join(', ') : 'Không có'}

Trả về JSON:
{
  "knowledgeTip": "1-2 câu tóm tắt kiến thức hoặc công thức cần nhớ để làm bài này",
  "howToDoSteps": ["Bước 1...", "Bước 2...", "Mẹo kiểm tra lại..."],
  "keywords": ["từ khóa hoặc dấu hiệu nhận biết (tối đa 4)"]
}`;

    const controller = new AbortController();
    const hintTimeoutMs = Math.min(this.TIMEOUT_MS, 10000);
    const timeout = setTimeout(() => controller.abort(), hintTimeoutMs);

    try {
      const response = await fetch(this.OLLAMA_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.MODEL_NAME,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          format: 'json',
          think: false,
          stream: false,
          options: {
            temperature: 0.2,
            num_ctx: 1024,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.status}`);
      }

      const data = (await response.json()) as OllamaChatResponseDto;
      const parsed = safeParseRoadmapJson(data.message?.content || '{}');
      const knowledgeTip = typeof parsed.knowledgeTip === 'string' ? parsed.knowledgeTip.trim() : '';
      const howToDoSteps = Array.isArray(parsed.howToDoSteps)
        ? parsed.howToDoSteps.map((s) => String(s).trim()).filter(Boolean).slice(0, 4)
        : [];
      const keywords = Array.isArray(parsed.keywords)
        ? parsed.keywords.map((s) => String(s).trim()).filter(Boolean).slice(0, 5)
        : [];

      if (!knowledgeTip && howToDoSteps.length === 0) {
        throw new Error('EMPTY_AI_HINT');
      }

      return {
        knowledgeTip,
        howToDoSteps,
        keywords,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

}