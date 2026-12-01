// Room types: how many people share the room. 1 = Solo.
// The price is PER PERSON, and bigger rooms cost less per person.
const ROOM_SIZES = [1, 2, 4, 6, 8];

const roomTypeName = (capacity) => (capacity === 1 ? 'Solo' : `${capacity} persons`);

module.exports = { ROOM_SIZES, roomTypeName };
