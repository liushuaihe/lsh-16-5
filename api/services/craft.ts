import { v4 as uuid } from "uuid"
import { query, run, transaction } from "../db.js"
import type { Card, CardRarity, CardInventory, CraftResult } from "../../shared/types.js"
import { RARITY_ORDER, CRAFT_REQUIREMENT } from "../../shared/types.js"

function getNextRarity(rarity: CardRarity): CardRarity | null {
  const index = RARITY_ORDER.indexOf(rarity)
  if (index === -1 || index === RARITY_ORDER.length - 1) return null
  return RARITY_ORDER[index + 1]
}

function findCardByNameAndRarity(name: string, rarity: CardRarity): Card | null {
  const cards = query<Card>(
    "SELECT * FROM cards WHERE name = ? AND rarity = ? LIMIT 1",
    [name, rarity]
  )
  return cards.length > 0 ? cards[0] : null
}

export function getCraftInventory(userId: string): CardInventory[] {
  const userCards = query<{
    cardId: string
    name: string
    rarity: string
    basePrice: number
    count: number
  }>(
    `SELECT c.id as cardId, c.name, c.rarity, c.basePrice, COUNT(uc.id) as count
     FROM user_cards uc
     JOIN cards c ON uc.cardId = c.id
     WHERE uc.userId = ? AND uc.listed = 0
     GROUP BY c.id, c.name, c.rarity, c.basePrice
     ORDER BY c.rarity ASC, c.name ASC`,
    [userId]
  )

  return userCards.map((uc) => {
    const rarity = uc.rarity as CardRarity
    const nextRarity = getNextRarity(rarity)
    const canCraft = nextRarity !== null && uc.count >= CRAFT_REQUIREMENT &&
      findCardByNameAndRarity(uc.name, nextRarity) !== null

    return {
      cardId: uc.cardId,
      name: uc.name,
      rarity,
      basePrice: uc.basePrice,
      count: uc.count,
      canCraft,
      nextRarity: nextRarity || undefined,
    }
  })
}

export function previewCraft(cardId: string): {
  sourceCard: Card | null
  targetCard: Card | null
  canCraft: boolean
  reason?: string
} {
  const sourceCards = query<Card>("SELECT * FROM cards WHERE id = ?", [cardId])
  if (sourceCards.length === 0) {
    return { sourceCard: null, targetCard: null, canCraft: false, reason: "卡牌不存在" }
  }

  const sourceCard = sourceCards[0]
  const nextRarity = getNextRarity(sourceCard.rarity)

  if (!nextRarity) {
    return { sourceCard, targetCard: null, canCraft: false, reason: "已是最高稀有度" }
  }

  const targetCard = findCardByNameAndRarity(sourceCard.name, nextRarity)

  if (!targetCard) {
    return { sourceCard, targetCard: null, canCraft: false, reason: "目标卡牌不存在" }
  }

  return { sourceCard, targetCard, canCraft: true }
}

export function performCraft(userId: string, cardId: string): CraftResult {
  return transaction(() => {
    const sourceCards = query<Card>("SELECT * FROM cards WHERE id = ?", [cardId])
    if (sourceCards.length === 0) {
      return { success: false, message: "卡牌不存在" }
    }

    const sourceCard = sourceCards[0]
    const nextRarity = getNextRarity(sourceCard.rarity)

    if (!nextRarity) {
      return { success: false, message: "已是最高稀有度，无法继续合成" }
    }

    const targetCard = findCardByNameAndRarity(sourceCard.name, nextRarity)
    if (!targetCard) {
      return { success: false, message: "目标卡牌不存在" }
    }

    const availableCards = query<{ id: string }>(
      `SELECT uc.id FROM user_cards uc
       WHERE uc.userId = ? AND uc.cardId = ? AND uc.listed = 0
       LIMIT ?`,
      [userId, cardId, CRAFT_REQUIREMENT]
    )

    if (availableCards.length < CRAFT_REQUIREMENT) {
      return { success: false, message: `需要 ${CRAFT_REQUIREMENT} 张未上架的 ${sourceCard.name}（${sourceCard.rarity}）` }
    }

    const consumedIds = availableCards.map((c) => c.id)
    for (const id of consumedIds) {
      run("DELETE FROM user_cards WHERE id = ?", [id])
    }

    const newUserCardId = uuid()
    run(
      "INSERT INTO user_cards (id, userId, cardId, listed, acquiredAt) VALUES (?, ?, ?, 0, ?)",
      [newUserCardId, userId, targetCard.id, Date.now()]
    )

    return {
      success: true,
      message: `合成成功！获得 ${targetCard.rarity} ${targetCard.name}`,
      consumedCardIds: consumedIds,
      newCard: targetCard,
      newUserCardId,
    }
  })
}

export function getAllCardsForCraft(): Card[] {
  return query<Card>("SELECT * FROM cards ORDER BY name, rarity")
}
