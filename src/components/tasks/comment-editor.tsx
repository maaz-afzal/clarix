"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown, type MarkdownStorage } from "tiptap-markdown";
import {
  Bold,
  Italic,
  Link as LinkIcon,
  Code,
  List,
  ListOrdered,
} from "lucide-react";
import { useImperativeHandle, forwardRef, useState } from "react";

export interface CommentEditorHandle {
  getMarkdown: () => string;
  clear: () => void;
  isEmpty: () => boolean;
}

interface CommentEditorProps {
  disabled?: boolean;
  placeholder?: string;
}

const CommentEditor = forwardRef<CommentEditorHandle, CommentEditorProps>(
  function CommentEditor({ disabled, placeholder }, ref) {
    const [linkMenuOpen, setLinkMenuOpen] = useState(false);
    const [linkUrl, setLinkUrl] = useState("");

    const editor = useEditor({
      immediatelyRender: false,
      editable: !disabled,
      extensions: [
        StarterKit.configure({
          heading: false,
          horizontalRule: false,
        }),
        Link.configure({
          openOnClick: false,
          autolink: true,
        }),
        Placeholder.configure({
          placeholder: placeholder ?? "Write a comment…",
        }),
        Markdown.configure({
          html: false,
          linkify: false,
        }),
      ],
      editorProps: {
        attributes: {
          class:
            "text-sm max-w-none focus:outline-none min-h-16 px-3 py-2 [&_p]:my-0 [&_ul]:my-1 [&_ol]:my-1",
        },
      },
    });

    useImperativeHandle(ref, () => ({
      getMarkdown: () => {
        if (!editor) return "";
        const storage = editor.storage as unknown as {
          markdown: MarkdownStorage;
        };
        return storage.markdown.getMarkdown().trim();
      },
      clear: () => {
        editor?.commands.clearContent();
      },
      isEmpty: () => !editor || editor.isEmpty,
    }));

    if (!editor) return null;

    function applyLink() {
      if (!linkUrl) {
        editor?.chain().focus().unsetLink().run();
      } else {
        editor
          ?.chain()
          .focus()
          .extendMarkRange("link")
          .setLink({ href: linkUrl })
          .run();
      }
      setLinkMenuOpen(false);
      setLinkUrl("");
    }

    return (
      <div className="relative rounded-lg border bg-background focus-within:ring-2 focus-within:ring-primary/50">
        <EditorContent editor={editor} />

        {editor && (
          <BubbleMenu
            editor={editor}
            shouldShow={({ state }) => {
              const { from, to } = state.selection;
              return from !== to;
            }}
            options={{ placement: "top", offset: 8 }}
            className="flex items-center gap-0.5 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
          >
            <ToolbarButton
              label="Bold"
              active={editor.isActive("bold")}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Italic"
              active={editor.isActive("italic")}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Link"
              active={editor.isActive("link")}
              onClick={() => {
                setLinkUrl(editor.getAttributes("link").href ?? "");
                setLinkMenuOpen((open) => !open);
              }}
            >
              <LinkIcon className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Code"
              active={editor.isActive("code")}
              onClick={() => editor.chain().focus().toggleCode().run()}
            >
              <Code className="h-3.5 w-3.5" />
            </ToolbarButton>

            <div className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />

            <ToolbarButton
              label="Bulleted list"
              active={editor.isActive("bulletList")}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              label="Numbered list"
              active={editor.isActive("orderedList")}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </ToolbarButton>

            {linkMenuOpen && (
              <div
                onMouseDown={(e) => e.preventDefault()}
                className="absolute left-0 top-full mt-1 flex items-center gap-1 rounded-lg border bg-popover p-1 shadow-md"
              >
                <input
                  autoFocus
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      applyLink();
                    }
                    if (e.key === "Escape") setLinkMenuOpen(false);
                  }}
                  placeholder="https://"
                  className="w-44 rounded border bg-background px-2 py-1 text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={applyLink}
                  className="rounded bg-primary px-2 py-1 text-xs text-primary-foreground hover:bg-primary/90"
                >
                  Apply
                </button>
              </div>
            )}
          </BubbleMenu>
        )}
      </div>
    );
  },
);

export default CommentEditor;

function ToolbarButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
        active
          ? "bg-accent text-accent-foreground"
          : "text-foreground hover:bg-accent"
      }`}
    >
      {children}
    </button>
  );
}
