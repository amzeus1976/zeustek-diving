import {
  currentDiveAccount,
  deleteLocalRecord,
  listLocalDiveRecords,
  saveLocalRecord,
} from './dive-store';
import { zeustekDb } from './db';
import { validatePractice, type PracticeRecord } from '../breathwork/practice';

export const BREATH_PRACTICE_KIND = 'breath-practice';
export const listBreathPractices = () =>
  listLocalDiveRecords<PracticeRecord>(BREATH_PRACTICE_KIND);
export async function saveBreathPractice(record: PracticeRecord) {
  validatePractice(record);
  const account = currentDiveAccount();
  if (!account) throw new Error('Sign in before saving a practice.');
  const existing = await zeustekDb.entities.get(
    `dive:${account}:${record.entityId}`,
  );
  if (
    existing &&
    (existing.deleted || existing.entityType !== BREATH_PRACTICE_KIND)
  )
    throw new Error('This practice is unavailable.');
  if (currentDiveAccount() !== account)
    throw new Error('Account changed. Reopen this practice.');
  return saveLocalRecord(BREATH_PRACTICE_KIND, { ...record });
}
export async function removeBreathPractice(id: string) {
  const row = await zeustekDb.entities.get(
    `dive:${currentDiveAccount()}:${id}`,
  );
  if (!row || row.deleted || row.entityType !== BREATH_PRACTICE_KIND)
    throw new Error('Load this practice before deleting it.');
  return deleteLocalRecord(id);
}
