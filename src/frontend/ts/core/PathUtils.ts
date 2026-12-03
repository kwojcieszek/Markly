/**
 * Synchronous path helpers that understand both Windows and POSIX separators.
 */
export class PathUtils
{
    private static readonly markdownExtensions = new Set(["md", "markdown", "mdown", "mkd", "mdx"]);

    public static separatorOf(path: string): string
    {
        return path.includes("\\") ? "\\" : "/";
    }

    public static dirname(path: string): string
    {
        const index = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));

        if (index < 0)
        {
            return "";
        }

        if (index === 2 && path[1] === ":")
        {
            return path.slice(0, 3);
        }

        if (index === 0)
        {
            return path.slice(0, 1);
        }

        return path.slice(0, index);
    }

    public static basename(path: string): string
    {
        const index = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));

        return index < 0 ? path : path.slice(index + 1);
    }

    public static extension(path: string): string
    {
        const name = PathUtils.basename(path);
        const index = name.lastIndexOf(".");

        return index <= 0 ? "" : name.slice(index + 1).toLowerCase();
    }

    public static isMarkdown(path: string): boolean
    {
        return PathUtils.markdownExtensions.has(PathUtils.extension(path));
    }

    public static isAbsolute(path: string): boolean
    {
        return /^[a-zA-Z]:[\\/]/.test(path) || path.startsWith("\\\\") || path.startsWith("/");
    }

    public static isExternalUrl(href: string): boolean
    {
        return /^[a-z][a-z0-9+.-]*:/i.test(href) && !/^[a-zA-Z]:[\\/]/.test(href);
    }

    public static join(directory: string, name: string): string
    {
        const separator = PathUtils.separatorOf(directory);
        const trimmed = directory.replace(/[\\/]+$/, "");

        return `${trimmed}${separator}${name}`;
    }

    /** Resolves a (possibly URL-encoded) relative reference against a directory. */
    public static resolve(baseDirectory: string, reference: string): string
    {
        const decoded = PathUtils.safeDecode(reference);

        if (PathUtils.isAbsolute(decoded))
        {
            return decoded;
        }

        const separator = PathUtils.separatorOf(baseDirectory);
        const parts = baseDirectory.split(/[\\/]/).filter((part, index) => part !== "" || index === 0);

        for (const segment of decoded.split(/[\\/]/))
        {
            if (segment === "" || segment === ".")
            {
                continue;
            }

            if (segment === "..")
            {
                if (parts.length > 1)
                {
                    parts.pop();
                }

                continue;
            }

            parts.push(segment);
        }

        return parts.join(separator);
    }

    /** Builds a Markdown link target: relative to the directory when possible, URL-encoded, with forward slashes. */
    public static toReference(directory: string | null, path: string): string
    {
        let target = path;

        if (directory !== null && PathUtils.isInside(directory, path))
        {
            target = path.slice(directory.replace(/[\\/]+$/, "").length + 1);
        }

        return encodeURI(target.replace(/\\/g, "/"))
            .replace(/\(/g, "%28")
            .replace(/\)/g, "%29");
    }

    /** Splits "file.md#section" into the path and the fragment. */
    public static splitFragment(href: string): [string, string]
    {
        const index = href.indexOf("#");

        if (index < 0)
        {
            return [href, ""];
        }

        return [href.slice(0, index), href.slice(index + 1)];
    }

    public static isSameFile(left: string | null, right: string | null): boolean
    {
        if (left === null || right === null)
        {
            return false;
        }

        return PathUtils.normalizeForCompare(left) === PathUtils.normalizeForCompare(right);
    }

    public static isInside(directory: string, path: string): boolean
    {
        const root = PathUtils.normalizeForCompare(directory).replace(/\/+$/, "");
        const candidate = PathUtils.normalizeForCompare(path);

        return candidate.startsWith(`${root}/`);
    }

    private static normalizeForCompare(path: string): string
    {
        return path.replace(/\\/g, "/").toLowerCase();
    }

    private static safeDecode(text: string): string
    {
        try
        {
            return decodeURIComponent(text);
        }
        catch
        {
            return text;
        }
    }
}
