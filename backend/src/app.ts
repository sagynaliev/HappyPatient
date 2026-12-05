import { receiptDeliveryRouter } from './receiptDelivery';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import router from './routes';
import { assistantRouter } from './assistant';
import { config } from './config';
import { errorHandler } from './middleware';
import { doctorApplicationsRouter } from './doctorApplications';

export const app = express();
// Behind the host's proxy (Render): take the caller's address from X-Forwarded-For so request limits apply per visitor.
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: config.FRONTEND_URL ?? false }));
// Documents have a bounded upload route; ordinary API requests keep the smaller limit.
app.use('/api/auth/doctor/register', express.json({ limit: '8mb' }));
app.use('/api/doctors/me/application', express.json({ limit: '8mb' }));
app.use(express.json());
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api', assistantRouter);
app.use('/api', receiptDeliveryRouter);
app.use('/api', doctorApplicationsRouter);
app.use('/api', router);
app.use(errorHandler);
