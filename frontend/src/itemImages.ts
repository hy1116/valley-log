// Images cut from the game by tools/ItemImages. The server may not have them, or may miss some.
// Browsers keep an image for a day: raise VERSION after changing images on the server. New ones need nothing.
const VERSION = 2
const path = (name: string) => `/api/item-images/${name}.png?v=${VERSION}`

// Recipe names have characters that file names cannot ("Warp Totem: Farm"). Same rule as tools/ItemImages.
const fileName = (id: string) => id.replace(/[^A-Za-z0-9]+/g, '_')

export const itemImage = (id: string) => path(encodeURIComponent(id))
export const craftingImage = (id: string) => path(`crafting/${fileName(id)}`)
/** A big craftable that has no crafting recipe, by id: those ids overlap with the ids of other items. */
export const bigCraftableImage = (id: string) => path(`big/${encodeURIComponent(id)}`)
export const villagerImage = (id: string) => path(`villagers/${fileName(id)}`)
