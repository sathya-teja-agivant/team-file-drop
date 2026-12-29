import { defineHandler } from "nitro";
import { getSessionUser } from "../../../utils/session";

export default defineHandler((event) => getSessionUser(event));
