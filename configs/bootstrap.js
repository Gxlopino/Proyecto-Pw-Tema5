// configs/bootstrap.js
import path from 'node:path';
import morgan from 'morgan';
import express from 'express';
import session from 'express-session';
import { fileURLToPath } from 'node:url';
import engine from 'ejs-mate';
import dotenv from 'dotenv';
import flash from 'connect-flash';
import connectPg from 'connect-pg-simple';
import pg from 'pg';

import websiteRoutes from '../website/configs/routes.js';
import adminRoutes from '../admin/configs/routes.js';
import apiRoutes from '../admin/configs/api_routes.js';
import db, { connection } from './database.js';
import {
  notFoundHandler, errorHandler, viewFlash, viewEnv, viewSession, viewHelpers,
  securityHeaders, sameOrigin,
} from './middlewares.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PgSession = connectPg(session);
dotenv.config();
export let sessionPool;
export let sessionStore;

export default function bootstrap(app) {
  if (app.locals.mesaBootstrap) return app;
  const production = process.env.NODE_ENV === 'production';
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)
    throw new Error('Configura SESSION_SECRET con al menos 32 caracteres en .env.');

  // Logs y controles comunes.
  if (!production || process.env.LOGGING === 'true') app.use(morgan('dev'));
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityHeaders);

  // Body parsers.
  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));
  app.use(sameOrigin);

  // Sesiones persistentes en PostgreSQL, compartidas por local y Vercel.
  sessionPool = new pg.Pool({
    ...connection, max: 2, idleTimeoutMillis: 1000, connectionTimeoutMillis: 10000,
  });
  sessionPool.on('error', () => console.error('Error en el pool de sesiones.'));
  sessionStore = new PgSession({
    pool: sessionPool, tableName: 'sesiones', createTableIfMissing: false,
    pruneSessionInterval: false,
    errorLog: () => console.error('No se pudo persistir la sesión.'),
  });
  const sessionConfig = {
    store: sessionStore, name: 'campus.sid', secret: process.env.SESSION_SECRET,
    resave: false, saveUninitialized: false,
    cookie: { secure: production, maxAge: 86400000, httpOnly: true, sameSite: 'lax' },
  };
  app.use(session(sessionConfig));
  app.use(flash());

  // Middlewares de las vistas, como en el proyecto original.
  app.use(viewFlash);
  app.use(viewEnv);
  app.use(viewSession);
  app.use(viewHelpers);

  // Vistas y archivos estáticos con rutas absolutas.
  const viewsPath = path.join(__dirname, '../views');
  app.engine('ejs', engine);
  app.set('view engine', 'ejs');
  app.set('views', [viewsPath]);
  app.use('/dist', express.static(path.join(__dirname, '../public/dist')));
  app.use(express.static(path.join(__dirname, '../public'), { index: false }));

  // Variables globales y rutas del proyecto.
  app.locals.siteTitle = process.env.SITE_TITLE || 'Mesa de Ayuda';
  app.locals.adminEmail = process.env.ADMIN_EMAIL || 'soporte.campus@ulima.edu.pe';
  app.get('/healthz', async (req, res) => {
    await db.authenticate();
    res.json({ status: 'ok', database: 'connected' });
  });
  app.use('/api', apiRoutes);
  app.use('/', adminRoutes);
  app.use('/', websiteRoutes);

  // Página no encontrada y errores de la API.
  app.use(notFoundHandler);
  app.use(errorHandler);
  app.locals.mesaBootstrap = true;
  return app;
}
