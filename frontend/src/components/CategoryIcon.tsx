import {
  Box,
  CircuitBoard,
  Cpu,
  Fan,
  HardDrive,
  MemoryStick,
  Monitor,
  Zap,
} from 'lucide-react'
import type { Category } from '@/types/api'

const ICONS = {
  processor: Cpu,
  motherboard: CircuitBoard,
  memory: MemoryStick,
  video_card: Monitor,
  power_supply: Zap,
  case: Box,
  storage: HardDrive,
  cooler: Fan,
} as const

/** Маленькая иконка категории комплектующего — для строк конфигуратора */
export default function CategoryIcon({ category, size = 16 }: { category: Category; size?: number }) {
  const Icon = ICONS[category] ?? Box
  return <Icon size={size} className="shrink-0 text-muted-foreground" aria-hidden />
}
