import { computed, ref, watch } from 'vue'
import type { AccountType, GamePlatform } from '@/types/game'

// Datos mínimos de stock que comparten juegos y combos
export interface StockInfo {
  version: GamePlatform
  stockAccounts?: number
  totalCorreos?: number
  stockByAccountType?: Record<AccountType, number>
}

const ALL_ACCOUNT_TYPES: AccountType[] = ['Principal PS4', 'Secundaria PS4', 'Principal PS5', 'Secundaria PS5']

// Tipos de cuenta que aplican según la versión (siempre, para mantener layout)
export const getAccountTypesByVersion = (version: GamePlatform): AccountType[] => {
  const types: AccountType[] = []
  if (version === 'PS4' || version === 'PS4 & PS5') {
    types.push('Principal PS4', 'Secundaria PS4')
  }
  if (version === 'PS5' || version === 'PS4 & PS5') {
    types.push('Principal PS5', 'Secundaria PS5')
  }
  return types.length > 0 ? types : [...ALL_ACCOUNT_TYPES]
}

export const hasAnyStock = (item: StockInfo): boolean => {
  return (item.stockAccounts !== undefined && item.stockAccounts > 0) ||
    (item.totalCorreos !== undefined && item.totalCorreos > 0)
}

// Tipos de cuenta con stock real (> 0). Si no hay desglose por tipo
// (documentos viejos sin sincronizar) se cae a todos los tipos de la versión.
export const getAvailableAccountTypes = (item: StockInfo): AccountType[] => {
  if (!hasAnyStock(item)) return []

  const byVersion = getAccountTypesByVersion(item.version)
  const stockByType = item.stockByAccountType
  if (!stockByType) return byVersion

  return byVersion.filter(type => (stockByType[type] ?? 0) > 0)
}

// Estado reactivo de selección de tipo de cuenta para una card
export const useAccountTypeSelection = (getItem: () => StockInfo) => {
  const selectedAccountType = ref<AccountType>('Principal PS4')

  const tieneStockDisponible = computed(() => hasAnyStock(getItem()))
  const allAccountTypesByVersion = computed(() => getAccountTypesByVersion(getItem().version))
  const availableAccountTypes = computed(() => getAvailableAccountTypes(getItem()))

  const isTypeAvailable = (type: AccountType): boolean => availableAccountTypes.value.includes(type)

  // Asegurar que el tipo seleccionado esté disponible
  watch(availableAccountTypes, (types) => {
    if (types.length > 0 && !types.includes(selectedAccountType.value)) {
      selectedAccountType.value = types[0] ?? 'Principal PS4'
    } else if (types.length === 0) {
      selectedAccountType.value = 'Principal PS4'
    }
  }, { immediate: true })

  return {
    selectedAccountType,
    tieneStockDisponible,
    allAccountTypesByVersion,
    availableAccountTypes,
    isTypeAvailable
  }
}
