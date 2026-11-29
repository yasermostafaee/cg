import { feedbackFailure, useUiText } from '../../i18n/locale.js';
import { useRef, useState } from 'react';
import type { TemplateInfo } from '@cg/shared-ipc';
import type { ControlLiveLayout } from '@cg/shared-schema';
import { APP_VERSION } from '../../appVersion.js';
import appFontsCss from '../../fonts.css?inline';
import { uuid } from '../../lib/uuid.js';
import { importTemplateFromBytes } from '../library/templateDelivery.js';
import { notifyLibraryChanged } from '../library/libraryChanged.js';
import {
  compileControlLiveLayout,
  createControlLiveLayout,
  readControlLiveLayout,
} from './controlLiveLayoutCompiler.js';
import { LiveLayoutEditor } from './LiveLayoutEditor.js';
import type { ControlLiveLayoutFrameAttachmentSource } from './controlLiveLayoutFrameAttachments.js';
import { readSavedControlLiveLayoutPackage } from './savedControlLiveLayoutPackage.js';

interface EditorRequest {
  channel: number;
  initial: ControlLiveLayout;
  background?: Blob;
  fonts?: ReadonlyMap<string, Blob>;
  attachments?: ReadonlyMap<string, ControlLiveLayoutFrameAttachmentSource>;
  fallbackFiles?: ReadonlyMap<string, Blob>;
  mode: 'create' | 'edit' | 'duplicate';
  expectedSource?: string;
}

export function useControlLiveLayoutEditor(
  onSave: (templateId: string, channel: number) => void,
  onError: (message: string) => void,
): {
  open: (channel: number, template?: TemplateInfo, duplicate?: boolean) => Promise<void>;
  close: () => void;
  busy: boolean;
  dialog: JSX.Element | null;
} {
  const localizeUi = useUiText();
  const [request, setRequest] = useState<EditorRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const close = (): void => {
    generation.current += 1;
    setBusy(false);
    setRequest(null);
  };
  const open = async (
    channel: number,
    template?: TemplateInfo,
    duplicate = false,
  ): Promise<void> => {
    const current = ++generation.current;
    const copyName = localizeUi('{name} copy');
    setBusy(true);
    try {
      let next: EditorRequest;
      if (template === undefined) {
        const settings = await window.cg.channelSettings.get();
        const raster =
          settings.settings.find((item) => item.channel === channel)?.raster ??
          settings.observed.find((item) => item.channel === channel)?.raster ??
          undefined;
        next = {
          channel,
          initial: {
            ...createControlLiveLayout(raster),
            name: localizeUi('New multi-plate layout'),
          },
          mode: 'create',
        };
      } else {
        const { bytes, sha256: expectedSource } = await readSavedControlLiveLayoutPackage(
          template.controlLiveLayoutSource,
        );
        const { layout, asset, fonts, attachments, fallbackFiles } =
          await readControlLiveLayout(bytes);
        const initial = duplicate
          ? {
              ...layout,
              id: uuid(),
              name: copyName.replace('{name}', () =>
                layout.name.slice(0, 120 - copyName.replace('{name}', '').length),
              ),
            }
          : { ...layout, id: template.templateId };
        next = {
          channel,
          initial,
          fonts,
          attachments,
          fallbackFiles,
          ...(asset === undefined ? {} : { background: asset }),
          mode: duplicate ? 'duplicate' : 'edit',
          ...(duplicate ? {} : { expectedSource }),
        };
      }
      if (generation.current === current) setRequest(next);
    } catch (error) {
      if (generation.current === current) {
        onError(feedbackFailure(error, 'The multi-plate layout could not be opened.'));
      }
    } finally {
      if (generation.current === current) setBusy(false);
    }
  };
  const save = async (
    layout: ControlLiveLayout,
    background: Blob | undefined,
    fonts: ReadonlyMap<string, Blob>,
    attachments: ReadonlyMap<string, ControlLiveLayoutFrameAttachmentSource>,
    fallbackFiles: ReadonlyMap<string, Blob>,
  ): Promise<void> => {
    if (request === null) return;
    const bytes = await compileControlLiveLayout(
      layout,
      background,
      fonts,
      attachments,
      fallbackFiles,
    );
    const saved = await importTemplateFromBytes(window.cg, bytes, {
      channel: request.channel,
      consoleVersion: APP_VERSION,
      fontsCss: appFontsCss,
      ...(request.expectedSource === undefined
        ? {}
        : { expectedControlLayoutSource: request.expectedSource }),
    });
    notifyLibraryChanged();
    onSave(saved.templateId, request.channel);
    close();
  };
  return {
    open,
    close,
    busy,
    dialog:
      request === null ? null : (
        <LiveLayoutEditor
          key={request.initial.id}
          channel={request.channel}
          initial={request.initial}
          initialFonts={request.fonts}
          initialAttachments={request.attachments}
          initialFallbackFiles={request.fallbackFiles}
          {...(request.background === undefined ? {} : { initialBackground: request.background })}
          mode={request.mode}
          onClose={close}
          onSave={save}
        />
      ),
  };
}
