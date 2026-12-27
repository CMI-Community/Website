import * as React from 'react'
import type { Editor } from '@tiptap/react'
import type { Content, UseEditorOptions } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import { useEditor } from '@tiptap/react'
import { TextAlign } from '@tiptap/extension-text-align'
import { Highlight } from '@tiptap/extension-highlight'
import { Subscript } from '@tiptap/extension-subscript'
import { Superscript } from '@tiptap/extension-superscript'
import { TextStyle } from '@tiptap/extension-text-style'
import { Placeholder, Selection } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { TableKit } from '@tiptap/extension-table'
import {
  Image,
  HorizontalRule,
  CodeBlockLowlight,
  Color,
  UnsetAllMarks,
  ResetMarksOnEnter,
  FileHandler,
  MarkdownPaste,
} from '../extensions'
import { cn } from '@/lib/utils'
import { fileToBase64, getOutput, randomId } from '../utils'
import { useThrottle } from '../hooks/use-throttle'
import { toast } from 'sonner'
import { err } from '@/studio'

export interface UseMinimalTiptapEditorProps extends UseEditorOptions {
  value?: Content
  output?: 'html' | 'json' | 'text' | 'markdown'
  placeholder?: string
  editorClassName?: string
  throttleDelay?: number
  onUpdate?: (content: Content) => void
  onBlur?: (content: Content) => void
  uploader?: (file: File) => Promise<string>
}

async function fakeuploader(file: File): Promise<string> {
  // NOTE: This is a fake upload function. Replace this with your own upload logic.
  // This function should return the uploaded image URL.

  // wait 3s to simulate upload
  await new Promise((resolve) => setTimeout(resolve, 3000))

  const src = await fileToBase64(file)

  return src
}

const createExtensions = ({
  placeholder,
  uploader,
  output = 'html',
}: {
  placeholder: string
  uploader?: (file: File) => Promise<string>
  output: UseMinimalTiptapEditorProps['output']
}) => [
  StarterKit.configure({
    blockquote: { HTMLAttributes: { class: 'block-node' } },
    // bold
    bulletList: { HTMLAttributes: { class: 'list-node' } },
    code: { HTMLAttributes: { class: 'inline', spellcheck: 'false' } },
    codeBlock: false,
    // document
    dropcursor: { width: 2, class: 'ProseMirror-dropcursor border' },
    // gapcursor
    // hardBreak
    heading: { HTMLAttributes: { class: 'heading-node' } },
    // undoRedo
    horizontalRule: false,
    // italic
    // listItem
    // listKeymap
    link: {
      enableClickSelection: true,
      openOnClick: false,
      HTMLAttributes: {
        class: 'link',
      },
    },
    orderedList: { HTMLAttributes: { class: 'list-node' } },
    paragraph: { HTMLAttributes: { class: 'text-node' } },
    // strike
    // text
    // underline
    // trailingNode
  }),

  Image.configure({
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'],
    maxFileSize: 12 * 1024 * 1024,
    allowBase64: true,
    uploadFn: async (file) => {
      return uploader ? await uploader(file) : await fakeuploader(file)
    },
    onToggle(editor, files, pos) {
      editor.commands.insertContentAt(
        pos,
        files.map((image) => {
          const blobUrl = URL.createObjectURL(image)
          const id = randomId()

          return {
            type: 'image',
            attrs: {
              id,
              src: blobUrl,
              alt: image.name,
              title: image.name,
              fileName: image.name,
            },
          }
        })
      )
    },

    onValidationError(errors) {
      errors.forEach((error) => {
        toast.error('图片需在 12 MB 以内，支持 JPG、PNG、WebP、GIF', {
          position: 'bottom-right',
          description: error.reason,
        })
      })
    },
    onActionSuccess({ action }) {
      const mapping = {
        copyImage: '复制图片',
        copyLink: '复制链接',
        download: '下载',
      }
      toast.success(mapping[action], {
        position: 'bottom-right',
        description: '操作成功',
      })
    },
    onActionError(error, { action }) {
      const mapping = {
        copyImage: '复制图片',
        copyLink: '复制链接',
        download: '下载',
      }
      toast.error(`${mapping[action]}失败`, {
        position: 'bottom-right',
        description: error.message,
      })
    },
  }),
  FileHandler.configure({
    allowBase64: true,
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'],
    maxFileSize: 12 * 1024 * 1024,
    onDrop: async (editor, files, pos) => {
      try {
        const images = await Promise.all(
          files.map(async (file) => ({
            type: 'image',
            attrs: { src: await (uploader || fileToBase64)(file), alt: file.name },
          }))
        )
        if (!editor.isDestroyed)
          editor.commands.insertContentAt(Math.min(editor.state.doc.content.size, pos), images)
      } catch (error) {
        err(error)
      }
    },
    onPaste: async (editor, files) => {
      try {
        const images = await Promise.all(
          files.map(async (file) => ({
            type: 'image',
            attrs: { src: await (uploader || fileToBase64)(file), alt: file.name },
          }))
        )
        if (!editor.isDestroyed) editor.commands.insertContent(images)
      } catch (error) {
        err(error)
      }
    },
    onValidationError: (errors) => {
      errors.forEach((error) => {
        toast.error('图片需在 12 MB 以内，支持 JPG、PNG、WebP、GIF', {
          position: 'bottom-right',
          description: error.reason,
        })
      })
    },
  }),
  Color,
  TextStyle,
  Selection,
  TextAlign.configure({ types: ['paragraph', 'heading'] }),
  Subscript,
  Superscript,
  Highlight.configure({ multicolor: true }),
  ...(output === 'html' ? [TableKit.configure({ table: { resizable: true } })] : []),
  UnsetAllMarks,
  HorizontalRule,
  ResetMarksOnEnter,
  CodeBlockLowlight,
  Placeholder.configure({ placeholder: () => placeholder }),
  // Add MarkdownPaste extension when output is markdown
  ...(output === 'markdown'
    ? [
        // Markdown with GFM support for tables, task lists, etc.
        Markdown.configure({
          markedOptions: {
            gfm: true,
          },
        }),
        // Task lists (checkboxes)
        TaskList.configure({
          HTMLAttributes: { class: 'task-list-node' },
        }),
        TaskItem.configure({
          nested: true,
        }),
        // Tables
        TableKit.configure({
          table: {
            resizable: true,
            HTMLAttributes: { class: 'table-node' },
          },
        }),
        MarkdownPaste,
      ]
    : []),
]

export const useMinimalTiptapEditor = ({
  value,
  output = 'html',
  placeholder = '',
  editorClassName,
  throttleDelay = 0,
  onUpdate,
  onBlur,
  uploader,
  ...props
}: UseMinimalTiptapEditorProps) => {
  const throttledSetValue = useThrottle((value: Content) => onUpdate?.(value), throttleDelay)

  const handleUpdate = React.useCallback(
    (editor: Editor) => throttledSetValue(getOutput(editor, output)),
    [output, throttledSetValue]
  )

  const handleCreate = React.useCallback(
    (editor: Editor) => {
      if (value && editor.isEmpty) {
        editor.commands.setContent(value, {
          emitUpdate: false,
          contentType: output === 'markdown' ? 'markdown' : undefined,
        })
      }
    },
    [value, output]
  )

  const handleBlur = React.useCallback(
    (editor: Editor) => onBlur?.(getOutput(editor, output)),
    [output, onBlur]
  )

  const editor = useEditor({
    immediatelyRender: false,
    extensions: createExtensions({ placeholder, uploader, output }),
    editorProps: {
      attributes: {
        autocomplete: 'off',
        autocorrect: 'off',
        autocapitalize: 'off',
        class: cn('focus:outline-hidden', editorClassName),
      },
    },
    onUpdate: ({ editor }) => handleUpdate(editor),
    onCreate: ({ editor }) => handleCreate(editor),
    onBlur: ({ editor }) => handleBlur(editor),
    ...props,
  })

  return editor
}

export default useMinimalTiptapEditor
