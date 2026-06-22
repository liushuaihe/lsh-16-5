import { Router, type Request, type Response } from "express"
import * as craftService from "../services/craft.js"

const router = Router()

router.get("/inventory", (req: Request, res: Response) => {
  const { userId } = req.query
  if (!userId) {
    res.status(400).json({ error: "缺少用户ID" })
    return
  }
  const result = craftService.getCraftInventory(userId as string)
  res.json(result)
})

router.get("/preview", (req: Request, res: Response) => {
  const { cardId } = req.query
  if (!cardId) {
    res.status(400).json({ error: "缺少卡牌ID" })
    return
  }
  const result = craftService.previewCraft(cardId as string)
  res.json(result)
})

router.post("/perform", (req: Request, res: Response) => {
  const { userId, cardId } = req.body
  if (!userId || !cardId) {
    res.status(400).json({ error: "参数不完整" })
    return
  }
  const result = craftService.performCraft(userId, cardId)
  if (!result.success) {
    res.status(400).json(result)
    return
  }
  res.json(result)
})

router.get("/cards", (_req: Request, res: Response) => {
  const result = craftService.getAllCardsForCraft()
  res.json(result)
})

export default router
