import "../styles/base.css";
import "../styles/app.css";
import "../styles/markdown.css";

import { MarklyApp } from "./app/MarklyApp";

const app = new MarklyApp();

app.start().catch((error: unknown) =>
{
    console.error("Markly failed to start", error);
});
