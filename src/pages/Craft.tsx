import { useState, useEffect, useCallback } from "react"
import { useAppStore } from "@/store"
import { api } from "@/api"
import type { CardInventory, Card, CardRarity } from "../../shared/types"
import { RARITY_COLORS, RARITY_BG, RARITY_ORDER, CRAFT_REQUIREMENT } from "../../shared/types"
import { motion, AnimatePresence } from "framer-motion"
import { Sparkles, ArrowRight, Package } from "lucide-react"

export default function Craft() {
  const { user, refreshBalance } = useAppStore()
  const [inventory, setInventory] = useState<CardInventory[]>([])
  const [selectedCard, setSelectedCard] = useState<CardInventory | null>(null)
  const [previewTarget, setPreviewTarget] = useState<Card | null>(null)
  const [crafting, setCrafting] = useState(false)
  const [showResult, setShowResult] = useState(false)
  const [resultCard, setResultCard] = useState<Card | null>(null)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [rarityFilter, setRarityFilter] = useState<CardRarity | "all">("all")

  const fetchInventory = useCallback(async () => {
    if (!user) return
    try {
      const data = await api.getCraftInventory(user.id)
      setInventory(data)
      if (selectedCard) {
        const updated = data.find((c) => c.cardId === selectedCard.cardId)
        if (updated) {
          setSelectedCard(updated)
        } else {
          setSelectedCard(null)
          setPreviewTarget(null)
        }
      }
    } catch {}
  }, [user, selectedCard])

  useEffect(() => {
    fetchInventory()
  }, [fetchInventory])

  useEffect(() => {
    const fetchPreview = async () => {
      if (!selectedCard) {
        setPreviewTarget(null)
        return
      }
      try {
        const preview = await api.previewCraft(selectedCard.cardId)
        setPreviewTarget(preview.targetCard)
      } catch {
        setPreviewTarget(null)
      }
    }
    fetchPreview()
  }, [selectedCard])

  const handleSelectCard = (card: CardInventory) => {
    if (card.count < CRAFT_REQUIREMENT || !card.nextRarity) return
    setSelectedCard(card)
    setShowResult(false)
    setResultCard(null)
    setMessage(null)
  }

  const handleCraft = async () => {
    if (!user || !selectedCard) return
    if (selectedCard.count < CRAFT_REQUIREMENT) return

    setCrafting(true)
    setShowResult(false)
    setMessage(null)

    try {
      const result = await api.performCraft(user.id, selectedCard.cardId)
      if (result.success && result.newCard) {
        setResultCard(result.newCard)
        setTimeout(() => setShowResult(true), 600)
        setMessage({ type: "success", text: result.message })
        refreshBalance()
        fetchInventory()
      } else {
        setMessage({ type: "error", text: result.message })
      }
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "合成失败" })
    } finally {
      setCrafting(false)
    }
  }

  const filteredInventory = rarityFilter === "all"
    ? inventory
    : inventory.filter((c) => c.rarity === rarityFilter)

  const craftableCards = inventory.filter((c) => c.canCraft)

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-gold text-lg tracking-wider flex items-center gap-2">
          <Sparkles size={20} />
          合成工坊
        </h1>
        <div className="text-xs text-dimmed">
          可合成: <span className="text-gold font-display">{craftableCards.length}</span> 种
        </div>
      </div>

      <div className="bg-secondary rounded-xl border border-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <Package size={16} className="text-gold" />
          <span className="text-sm text-white">合成配方</span>
        </div>
        <p className="text-xs text-muted">
          消耗 <span className="text-gold font-bold">{CRAFT_REQUIREMENT}</span> 张同名低阶卡牌，可合成 1 张同名高阶卡牌。已挂单的卡牌无法参与合成。
        </p>
        <div className="flex items-center gap-2 mt-3">
          {(["all", ...RARITY_ORDER] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRarityFilter(r)}
              className={`px-3 py-1 rounded text-xs transition-all ${
                rarityFilter === r
                  ? "bg-gold text-primary font-bold"
                  : "bg-card text-muted hover:text-white"
              }`}
            >
              {r === "all" ? "全部" : r}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-secondary rounded-xl border border-border p-5">
          <h2 className="text-sm text-white font-medium mb-4">选择材料卡</h2>
          {filteredInventory.length === 0 ? (
            <div className="flex items-center justify-center h-64 text-dimmed text-xs">
              暂无符合条件的卡牌
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-96 overflow-y-auto">
              {filteredInventory.map((card) => (
                <button
                  key={card.cardId}
                  onClick={() => handleSelectCard(card)}
                  disabled={card.count < CRAFT_REQUIREMENT || !card.nextRarity}
                  className={`relative rounded-lg border p-3 text-left transition-all ${
                    selectedCard?.cardId === card.cardId
                      ? "border-gold ring-2 ring-gold/30"
                      : card.count >= CRAFT_REQUIREMENT && card.nextRarity
                        ? "border-border hover:border-gold/50"
                        : "border-border/50 opacity-50 cursor-not-allowed"
                  }`}
                  style={{ backgroundColor: RARITY_BG[card.rarity] }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                      style={{
                        color: RARITY_COLORS[card.rarity],
                        backgroundColor: "rgba(0,0,0,0.3)",
                      }}
                    >
                      {card.rarity}
                    </span>
                    <span className="text-[10px] text-white/70">×{card.count}</span>
                  </div>
                  <p className="text-xs text-white truncate">{card.name}</p>
                  {card.canCraft && (
                    <div className="absolute top-1 right-1">
                      <Sparkles size={12} className="text-gold" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-secondary rounded-xl border border-border p-5">
          <h2 className="text-sm text-white font-medium mb-4">合成预览</h2>

          {selectedCard && previewTarget ? (
            <div className="space-y-5">
              <div className="flex items-center justify-center gap-4">
                <motion.div
                  key={`source-${selectedCard.cardId}`}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="rounded-lg border p-4 text-center w-28"
                  style={{
                    borderColor: RARITY_COLORS[selectedCard.rarity],
                    backgroundColor: RARITY_BG[selectedCard.rarity],
                  }}
                >
                  <span
                    className="text-[10px] font-bold"
                    style={{ color: RARITY_COLORS[selectedCard.rarity] }}
                  >
                    {selectedCard.rarity}
                  </span>
                  <p className="text-sm text-white mt-1">{selectedCard.name}</p>
                  <p className="text-xs text-dimmed mt-1">×{CRAFT_REQUIREMENT}</p>
                </motion.div>

                <ArrowRight size={24} className="text-gold" />

                <AnimatePresence mode="wait">
                  {showResult && resultCard ? (
                    <motion.div
                      key="result"
                      initial={{ rotateY: -180, scale: 0.5, opacity: 0 }}
                      animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                      transition={{ duration: 0.6 }}
                      className="rounded-lg border p-4 text-center w-28 relative"
                      style={{
                        borderColor: RARITY_COLORS[resultCard.rarity],
                        backgroundColor: RARITY_BG[resultCard.rarity],
                      }}
                    >
                      {resultCard.rarity === "SSR" && (
                        <div className="absolute inset-0 animate-shimmer rounded-lg" />
                      )}
                      <span
                        className="text-[10px] font-bold relative z-10"
                        style={{ color: RARITY_COLORS[resultCard.rarity] }}
                      >
                        {resultCard.rarity}
                      </span>
                      <p className="text-sm text-white mt-1 relative z-10">{resultCard.name}</p>
                      <p className="text-xs text-gold mt-1 relative z-10">NEW!</p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="preview"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="rounded-lg border border-dashed p-4 text-center w-28"
                      style={{
                        borderColor: RARITY_COLORS[previewTarget.rarity],
                        backgroundColor: `${RARITY_BG[previewTarget.rarity]}`,
                      }}
                    >
                      <span
                        className="text-[10px] font-bold"
                        style={{ color: RARITY_COLORS[previewTarget.rarity] }}
                      >
                        {previewTarget.rarity}
                      </span>
                      <p className="text-sm text-white mt-1">{previewTarget.name}</p>
                      <p className="text-xs text-dimmed mt-1">预览</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="bg-card rounded-lg p-3 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-muted">消耗材料</span>
                  <span className="text-white">
                    {selectedCard.rarity} {selectedCard.name} × {CRAFT_REQUIREMENT}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">获得卡牌</span>
                  <span style={{ color: RARITY_COLORS[previewTarget.rarity] }}>
                    {previewTarget.rarity} {previewTarget.name} × 1
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">当前持有</span>
                  <span className={selectedCard.count >= CRAFT_REQUIREMENT ? "text-up" : "text-down"}>
                    {selectedCard.count} 张
                  </span>
                </div>
              </div>

              <button
                onClick={handleCraft}
                disabled={crafting || selectedCard.count < CRAFT_REQUIREMENT}
                className="w-full bg-gold text-primary font-bold rounded-lg py-3 text-sm hover:bg-gold/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {crafting ? (
                  <>
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    >
                      <Sparkles size={16} />
                    </motion.div>
                    合成中...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    立即合成
                  </>
                )}
              </button>

              {message && (
                <motion.p
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`text-xs text-center ${
                    message.type === "success" ? "text-up" : "text-down"
                  }`}
                >
                  {message.text}
                </motion.p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-64 text-dimmed text-xs">
              选择左侧卡牌查看合成预览
            </div>
          )}
        </div>
      </div>

      <div className="bg-secondary rounded-xl border border-border p-5">
        <h2 className="text-sm text-white font-medium mb-4">稀有度说明</h2>
        <div className="flex flex-wrap gap-4">
          {RARITY_ORDER.map((rarity, index) => (
            <div key={rarity} className="flex items-center gap-2">
              <span
                className="px-2 py-0.5 rounded text-xs font-bold"
                style={{
                  backgroundColor: RARITY_BG[rarity],
                  color: RARITY_COLORS[rarity],
                }}
              >
                {rarity}
              </span>
              {index < RARITY_ORDER.length - 1 && (
                <ArrowRight size={14} className="text-dimmed" />
              )}
            </div>
          ))}
        </div>
        <p className="text-xs text-dimmed mt-3">
          SSR 为最高稀有度，无法继续合成
        </p>
      </div>
    </div>
  )
}
