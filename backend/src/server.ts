import express from "express";
import { PORT } from "./config";
import { errorHandler, notFound, requestLogger } from "./middleware";
import authRouter from "./routes/auth";
import bookingsRouter from "./routes/bookings";
import buildingsRouter from "./routes/buildings";
import clubsRouter from "./routes/clubs";
import notesRouter from "./routes/notes";
import reviewsRouter from "./routes/reviews";
import roomsRouter from "./routes/rooms";
import scheduleRouter from "./routes/schedule";
import settingsRouter from "./routes/settings";

const app = express();

app.use(express.json());
app.use(requestLogger);

app.use("/api/auth", authRouter);
app.use("/api/buildings", buildingsRouter);
app.use("/api/rooms", roomsRouter);
app.use("/api/schedule", scheduleRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/clubs", clubsRouter);
app.use("/api/settings", settingsRouter);
// These two have paths under /rooms/:id as well as their own, so they define full paths
app.use("/api", reviewsRouter);
app.use("/api", notesRouter);

app.use(notFound);
app.use(errorHandler);

// Exported so the tests can read which free port they got and stop the server
export const server = app.listen(PORT, (error) => {
  if (error) throw error;
});
