import * as fs from 'node:fs';
import * as path from 'node:path';
import { z } from 'zod';
import { PlayoutProgrammeGainStateSchema } from './playout-programme-gain.js';

const channelNumber = z.number().int().positive().safe();
const receiptSchema = z.object({
  channel: channelNumber,
  target: z.object({
    origin: z.string().url(),
    code: z.string().min(1),
    casparChannel: channelNumber,
    generation: z.string().min(1),
  }),
  state: PlayoutProgrammeGainStateSchema,
  manual: z.boolean(),
});
const fileSchema = z.object({ version: z.literal(1), receipts: z.array(receiptSchema) });

/** The acknowledged mute and its revision. Operator sessions are never retained on disk. */
export type PlaylistMuteReceipt = z.infer<typeof receiptSchema>;

export function readPlaylistMuteReceipts(file: string): PlaylistMuteReceipt[] {
  try {
    return fileSchema
      .parse(JSON.parse(fs.readFileSync(file, 'utf8')))
      .receipts.filter(
        ({ target, state }) =>
          state.muted === true &&
          state.target.casparChannel === target.casparChannel &&
          state.channelCode.toLowerCase() === target.code.toLowerCase(),
      );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      process.stderr.write('[caspar-bridge] Could not read the saved Playlist mute receipts.\n');
    return [];
  }
}

export function savePlaylistMuteReceipts(
  file: string,
  receipts: readonly PlaylistMuteReceipt[],
): void {
  const temporary = `${file}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(temporary, JSON.stringify({ version: 1, receipts }), 'utf8');
    fs.renameSync(temporary, file);
  } catch {
    process.stderr.write('[caspar-bridge] Could not save the Playlist mute receipts.\n');
  }
}
