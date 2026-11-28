import { mountTool } from "../../shared/ToolApp";
import Page from "./App";

mountTool("/:handle?", Page);
