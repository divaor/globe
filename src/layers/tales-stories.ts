// The tales of the map (layers/packs/tales.ts, v0.107.0) that a story of Time travel tells too: the collection, the story, its
// step (from 0) and the item whose card opens there. scripts/test/tales.mjs checks that they exist.
export const TALE_STORIES: Record<string, [string, string, number, string]> = {
  cinderella: ['books', 'tales-that-travel', 4, 'ye-xian'],
  'the-monkey-and-the-crocodile': ['books', 'tales-that-travel', 1, 'panchatantra'],
  scheherazade: ['books', 'tales-that-travel', 3, 'one-thousand-and-one-nights'],
  aladdin: ['books', 'tales-that-travel', 8, 'aladdin'],
  'ali-baba': ['books', 'tales-that-travel', 8, 'ali-baba'],
  'the-little-mermaid': ['books', 'tales-that-travel', 11, 'the-little-mermaid'],
  'the-emperors-new-clothes': ['books', 'tales-that-travel', 11, 'el-conde-lucanor'],
  'brer-rabbit-and-the-tar-baby': ['books', 'tales-that-travel', 13, 'brer-rabbit'],
  pinocchio: ['books', 'tales-that-travel', 14, 'the-adventures-of-pinocchio'],
  'little-red-riding-hood': ['books', 'tales-that-travel', 7, 'histoires-ou-contes-du-temps-passe'],
  'hansel-and-gretel': ['books', 'tales-that-travel', 10, 'grimms-fairy-tales'],
  'tortoise-and-the-hare': ['books', 'tales-that-travel', 0, 'aesop'],
};
