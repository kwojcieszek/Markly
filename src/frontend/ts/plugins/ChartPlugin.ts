import type { Chart, ChartConfiguration } from "chart.js";

import { HtmlUtils } from "../core/HtmlUtils";
import { I18n } from "../i18n/I18n";
import { PluginMarkup } from "../core/PluginMarkup";
import type { MarkdownPlugin } from "./MarkdownPlugin";
import type { PluginRenderContext } from "./PluginRenderContext";
import type { PluginSnippet } from "./PluginSnippet";

type ChartConstructor = typeof Chart;

/**
 * Charts from ```chart code blocks containing a Chart.js configuration in JSON
 * ({ "type": "bar", "data": { ... }, "options": { ... } }). Chart.js is loaded on first use.
 */
export class ChartPlugin implements MarkdownPlugin
{
    private static readonly blockSelector = ".chart-block";

    private readonly charts = new Set<Chart>();
    private loader: Promise<ChartConstructor> | null = null;

    public readonly id = "chartjs";
    public readonly name = "Chart.js";
    public readonly description = "Charts from ```chart code blocks with a Chart.js configuration in JSON (bar, line, pie, doughnut, radar ...).";
    public readonly languages: readonly string[] = ["chart", "chartjs"];
    public readonly snippets: readonly PluginSnippet[] =
    [
        {
            id: "chart-bar",
            title: "Insert chart",
            icon: "chart",
            text: [
                "```chart",
                "{",
                "  \"type\": \"bar\",",
                "  \"data\": {",
                "    \"labels\": [\"Q1\", \"Q2\", \"Q3\", \"Q4\"],",
                "    \"datasets\": [{ \"label\": \"Sales\", \"data\": [12, 19, 7, 15] }]",
                "  }",
                "}",
                "```",
                ""
            ].join("\n")
        }
    ];

    public renderCodeBlock(): string
    {
        return `<div class="chart-block"><canvas></canvas></div>`;
    }

    public async afterRender(container: HTMLElement, context: PluginRenderContext): Promise<void>
    {
        this.destroyDetached();

        const blocks = Array.from(container.querySelectorAll<HTMLElement>(ChartPlugin.blockSelector));

        if (blocks.length === 0)
        {
            return;
        }

        const ChartClass = await this.load();

        this.applyTheme(ChartClass);

        for (const block of blocks)
        {
            if (!context.isCurrent())
            {
                return;
            }

            this.renderChart(ChartClass, block);
        }
    }

    private load(): Promise<ChartConstructor>
    {
        this.loader ??= import("chart.js/auto").then((module) => module.default);

        return this.loader;
    }

    private renderChart(ChartClass: ChartConstructor, block: HTMLElement): void
    {
        const canvas = block.querySelector("canvas");

        if (canvas === null)
        {
            return;
        }

        try
        {
            const config = JSON.parse(PluginMarkup.sourceOf(block)) as ChartConfiguration;

            config.options = { ...config.options, animation: false, responsive: true };

            this.charts.add(new ChartClass(canvas, config));
        }
        catch (error)
        {
            const message = error instanceof Error ? error.message : String(error);

            block.classList.add("error");
            block.innerHTML = `<div class="plugin-error"><strong>${HtmlUtils.escape(I18n.t("plugin.chartError"))}</strong><pre>${HtmlUtils.escape(message)}</pre></div>`;
        }
    }

    /** Uses the colors of the current theme for texts and grid lines. */
    private applyTheme(ChartClass: ChartConstructor): void
    {
        const style = getComputedStyle(document.documentElement);

        ChartClass.defaults.color = style.getPropertyValue("--text-muted").trim();
        ChartClass.defaults.borderColor = style.getPropertyValue("--border").trim();
        ChartClass.defaults.font.family = style.getPropertyValue("--preview-font").trim();
    }

    private destroyDetached(): void
    {
        for (const chart of Array.from(this.charts))
        {
            if (!chart.canvas.isConnected)
            {
                chart.destroy();
                this.charts.delete(chart);
            }
        }
    }
}
