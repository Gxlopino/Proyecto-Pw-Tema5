import path from "node:path";
import { rutaInicio } from "./helpers.js";
// Controles de vistas y API de Mesa de ayuda.
import { Usuario } from "../admin/models/index.js";
import { destroySession } from "../admin/controllers/sesion_controllers.js";
import { ServiceError, requireValue as need } from "../admin/services/common.js";

export function soloLogueado(req, res, next) {
  if (!req.user) return res.redirect("/login");
  next();
}
const soloRol = (rol) => (req, res, next) => {
  if (!req.user) return res.redirect("/login");
  if (req.user.rol !== rol) return res.status(403).render("403", {
    seccion: "esta sección", rol: req.user.rol,
    exclusivo: `Acceso exclusivo para ${rol}.`,
  });
  next();
};
export const soloUsuario = soloRol("usuario");
export const soloTecnico = soloRol("tecnico");
export const soloSupervisor = soloRol("supervisor");
export function redireccionarSiLogueado(req, res, next) {
  if (req.user) return res.redirect(res.locals.rutaInicio);
  next();
}

export const authenticated = (req, res, next) => {
  need(req.user, "Debes iniciar sesión.", 401);
  next();
};
export const role =
  (...roles) =>
  (req, res, next) => {
    need(req.user, "Debes iniciar sesión.", 401);
    need(
      roles.includes(req.user.rol),
      "No tienes permiso para esta operación.",
      403,
    );
    next();
  };

export function securityHeaders(req, res, next) {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "X-Frame-Options": "DENY",
  });
  if (req.path.startsWith("/api/") || !path.extname(req.path))
    res.set("Cache-Control", "no-store");
  next();
}

export function sameOrigin(req, res, next) {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("origin");
    if (
      req.get("sec-fetch-site") === "cross-site" ||
      (origin && origin !== `${req.protocol}://${req.get("host")}`)
    )
      throw new ServiceError("Origen no autorizado.", 403);
  }
  next();
}

// Variables para las vistas, con los mismos nombres del proyecto original.
export function viewFlash(req, res, next) {
  res.locals.successMessage = typeof req.flash === "function" ? req.flash("success") : [];
  res.locals.errorMessage = typeof req.flash === "function" ? req.flash("error") : [];
  next();
}

export function viewEnv(req, res, next) {
  Object.assign(res.locals, {
    BASE_URL: "/", STATIC_URL: "/", FILES_URL: "/", ACCESS_URL: "/",
  });
  next();
}

export async function viewSession(req, res, next) {
  req.user = null;
  if (req.session.userId) {
    const user = await Usuario.findByPk(req.session.userId);
    if (user?.estado === "activo" && user.sessionVersion === req.session.version)
      req.user = user;
    else await destroySession(req);
  }
  Object.assign(res.locals, {
    isAuthenticated: !!req.user, role: req.user?.rol,
    username: req.user?.email, session: req.session,
  });
  next();
}

export function viewHelpers(req, res, next) {
  Object.assign(res.locals, {
    title: "Mesa de Ayuda · Campus",
    siteTitle: process.env.SITE_TITLE || "Mesa de Ayuda",
    rutaInicio: req.user ? rutaInicio(req.user.rol) : "/login",
  });
  next();
}

export function notFoundHandler(req, res) {
  if (req.path.startsWith("/api/"))
    return res
      .status(404)
      .json({
        success: false,
        message: "Recurso no encontrado.",
        data: null,
        error: null,
      });
  res.status(404).render("404", { message: "La página no existe." });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const code = err.original?.code;
  const status =
    err.status || (["23505", "23503", "23514"].includes(code) ? 409 : 500);
  const message =
    status === 500
      ? "No se pudo completar la operación. Revisa la configuración y conexión del servidor."
      : code === "23505"
        ? "Ya existe un registro con esos datos."
        : code === "23503"
          ? "El registro está relacionado con otros datos."
          : code === "23514"
            ? "Los datos no cumplen las restricciones."
            : err.message;
  if (status === 500) console.error("Error de servidor:", err.name, code || "");
  res
    .status(status)
    .json({ success: false, message, data: null, error: err.errores || null });
}
