// Images cut from the game by tools/ItemImages. The server may not have them, or may miss some.
const path = (name: string) => `/api/item-images/${name}.png`

// Recipe names have characters that file names cannot ("Warp Totem: Farm"). Same rule as tools/ItemImages.
const fileName = (id: string) => id.replace(/[^A-Za-z0-9]+/g, '_')

export const itemImage = (id: string) => path(encodeURIComponent(id))
export const craftingImage = (id: string) => path(`crafting/${fileName(id)}`)
export const villagerImage = (id: string) => path(`villagers/${fileName(id)}`)
