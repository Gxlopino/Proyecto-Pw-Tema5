// La aplicación se configura una sola vez mediante configs/bootstrap.js.
import express from "express";
import bootstrap from "./configs/bootstrap.js";
export { sessionPool, sessionStore } from "./configs/bootstrap.js";
export const app = bootstrap(express());
export default app;
