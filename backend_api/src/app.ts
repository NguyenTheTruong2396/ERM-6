import express, { Application, Request, Response } from "express";
import cors from "cors";
import path from "path";

// Initialize Express application
const app: Application = express();

// Configure middlewares for Express application
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Cho phép Flutter / Web truy cập trực tiếp file ảnh đã upload qua URL
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

import realtimeRoutes from "./core/realtime/realtime.route";
import { realtimeMutationMiddleware } from "./core/realtime/realtime.hub";
app.use("/api/realtime", realtimeRoutes);
app.use("/api", realtimeMutationMiddleware);

// Health check route
app.get("/", (req: Request, res: Response) => {
  res.status(200).json({ success: true, message: "ERM-6 API Server is running!" });
});

import authRoutes from "./modules/auth/auth.route";
import userRoutes from "./modules/users/users.route";
import familyRoutes from './modules/family/family.route';
// Mount all auth module routes under prefix /api/auth
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use('/api/family', familyRoutes);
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

// classes
import classesRoutes from './modules/classes/classes.route';
app.use('/api/classes', classesRoutes);

// analytics
import analyticsRoutes from './modules/analytics/analytics.route';
app.use('/api/analytics', analyticsRoutes);

// submissions
import submissionRoutes from './modules/submissions/submission.route';
app.use('/api/submissions', submissionRoutes);

// roadmap
import roadmapRoutes from './modules/roadmap/roadmap.route';
app.use('/api/roadmap', roadmapRoutes);

// system
import systemRoutes from './modules/system/system.route';
app.use('/api/system', systemRoutes);

// Handle 404 Not Found for undefined routes
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

export default app;
