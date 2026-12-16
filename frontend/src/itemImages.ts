// tools/ItemImages로 게임에서 잘라 낸 이미지. 서버에 없거나 일부만 있을 수 있다.
// 브라우저가 하루 동안 보관하니 서버의 이미지를 바꾸면 VERSION을 올린다. 새로 넣을 때는 올리지 않아도 된다.
const VERSION = 2
const path = (name: string) => `/api/item-images/${name}.png?v=${VERSION}`

// 레시피 이름에는 파일 이름에 쓸 수 없는 글자가 있다("Warp Totem: Farm"). tools/ItemImages와 같은 규칙을 쓴다.
const fileName = (id: string) => id.replace(/[^A-Za-z0-9]+/g, '_')

export const itemImage = (id: string) => path(encodeURIComponent(id))
export const craftingImage = (id: string) => path(`crafting/${fileName(id)}`)
/** 제작 레시피가 없는 큰 제작품, id별. 이 id는 다른 아이템의 id와 겹친다. */
export const bigCraftableImage = (id: string) => path(`big/${encodeURIComponent(id)}`)
export const powerImage = (id: string) => path(`powers/${fileName(id)}`)
export const villagerImage = (id: string) => path(`villagers/${fileName(id)}`)
