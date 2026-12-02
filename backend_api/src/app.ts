import express, { Application, Request, Response } from "express";
import cors from "cors";

// Initialize Express application
const app: Application = express();

// Configure middlewares for Express application
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check route
app.get("/", (req: Request, res: Response) => {
  res.status(200).json({ success: true, message: "ERM-6 API Server is running!" });
});

import authRoutes from "./modules/auth/auth.route";
// Mount all auth module routes under prefix /api/auth
app.use("/api/auth", authRoutes);

//module AI
import aiRoutes from "./modules/ai/ai.route";
app.use('/api/ai', aiRoutes);

// speech_ai
import speechaiRoutes from "./modules/speech-ai/speech_ai.route"
app.use('/api/speech_ai', speechaiRoutes);

// lesson_program
import lessonProgramRoutes from "./modules/lesson_program/lesson_program.route";
app.use('/api/lesson_program', lessonProgramRoutes);

// question
import questionRRoutes from "./modules/questions/question.route";
app.use('/api/questions', questionRRoutes );

//tests
import testRoutes from './modules/tests/test.route';
app.use('/api/tests', testRoutes);

// submissions
import submissionRoutes from './modules/submissions/submission.route';
app.use('/api/submissions', submissionRoutes);

// roadmap
import roadmapRoutes from './modules/roadmap/roadmap.route';
app.use('/api/roadmap', roadmapRoutes);

// Handle 404 Not Found for undefined routes
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

export default app;
