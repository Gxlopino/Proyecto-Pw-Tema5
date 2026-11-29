//admin/models/sede.js

import { make, D, db, S, T, I, B } from "./base.js";
const Sede = make("sedes", { nombre: S, direccion: S, activa: B });
export default Sede;
