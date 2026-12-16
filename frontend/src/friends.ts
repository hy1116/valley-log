// 비교하려고 추가한 친구 농장. 계정이 없어서 이 브라우저에만 저장한다.
const KEY = 'valleylog.friendFarms'
const MAX = 20

export interface FriendFarm {
  id: string
  name: string
}

export function loadFriends(): FriendFarm[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as FriendFarm[]
  } catch {
    return []
  }
}

/** 맨 앞에 넣는다. 다음에 열 때 마지막으로 비교한 친구가 먼저 보인다. */
export function rememberFriend(friend: FriendFarm): FriendFarm[] {
  const friends = [friend, ...loadFriends().filter((f) => f.id !== friend.id)].slice(0, MAX)
  localStorage.setItem(KEY, JSON.stringify(friends))
  return friends
}

export function forgetFriend(id: string): FriendFarm[] {
  const friends = loadFriends().filter((f) => f.id !== id)
  localStorage.setItem(KEY, JSON.stringify(friends))
  return friends
}

/** 붙여 넣은 농장 링크(어느 탭이든)나 농장 id에서 id를 찾는다. 없으면 null. */
export function farmIdIn(text: string): string | null {
  return /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i.exec(text)?.[0].toLowerCase() ?? null
}
