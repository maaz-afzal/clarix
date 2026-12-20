import ReactMarkdown, { type Components } from "react-markdown";

interface MarkdownContentProps {
  content: string;
}

const components: Components = {
  p: ({ children }) => <p className="text-sm leading-relaxed">{children}</p>,
  strong: ({ children }) => (
    <strong className="font-semibold">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-2 hover:no-underline"
    >
      {children}
    </a>
  ),
  code: ({ children }) => (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-md bg-muted p-2 text-xs">
      {children}
    </pre>
  ),
  ul: ({ children }) => (
    <ul className="list-disc space-y-0.5 pl-5 text-sm">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal space-y-0.5 pl-5 text-sm">{children}</ol>
  ),
  li: ({ children }) => <li>{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 pl-3 text-sm text-muted-foreground">
      {children}
    </blockquote>
  ),
};

export default function MarkdownContent({ content }: MarkdownContentProps) {
  return (
    <div className="space-y-2">
      <ReactMarkdown components={components}>{content}</ReactMarkdown>
    </div>
  );
}
