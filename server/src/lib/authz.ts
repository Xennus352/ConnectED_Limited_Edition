import { Request } from "express";

import { prisma } from "../config/prisma";
import { forbidden } from "./errors";
import { teacherScope as resolveTeacherScope } from "./teaching";

export * from "./teaching";
export * from "./teaching-scope";
export * from "./authz-shim";
