<script setup lang="ts">
import { computed } from 'vue'
import type { ComboSummary } from '@/types/combo'
import { useCartStore } from '@/stores/cart'
import { useCurrency } from '@/composables/useCurrency'
import { ShoppingCart, Check, Info, Package } from 'lucide-vue-next'
import type { GameSummary, AccountType } from '@/types/game'
import { useAccountTypeSelection } from '@/composables/useAccountTypeSelection'

interface Props {
  combo: ComboSummary
  showAddToCart?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showAddToCart: true
})

const emit = defineEmits<{
  showInfo: [combo: ComboSummary]
}>()

const cartStore = useCartStore()
const { formatPrice, getPrice } = useCurrency()

const {
  selectedAccountType,
  tieneStockDisponible,
  allAccountTypesByVersion,
  availableAccountTypes,
  isTypeAvailable
} = useAccountTypeSelection(() => props.combo)

const formatearPrecio = (precio: number): string => {
  return formatPrice(precio)
}

// Precio legacy único (combos viejos sin precios diferenciados)
const precioLegacy = computed(() => props.combo.precio || props.combo.costo || 0)

// Precio del tipo de cuenta seleccionado según la moneda actual
const precioOriginal = computed(() => {
  return props.combo.precios
    ? getPrice(props.combo.precios, selectedAccountType.value)
    : precioLegacy.value
})

const precioCombo = computed(() => {
  if (props.combo.descuento && props.combo.descuento > 0) {
    return precioOriginal.value * (1 - props.combo.descuento / 100)
  }
  return precioOriginal.value
})

const puedeAgregar = computed(() => tieneStockDisponible.value && availableAccountTypes.value.length > 0)

const isInCart = computed(() => cartStore.isInCart(props.combo.id, selectedAccountType.value))
const currentQuantity = computed(() => cartStore.getItemQuantity(props.combo.id, selectedAccountType.value))

const getShortLabel = (type: AccountType): string => type.split(' ')[0] ?? type

const handleAddToCart = (): void => {
  if (!puedeAgregar.value || !isTypeAvailable(selectedAccountType.value)) return

  // Convertir combo a GameSummary para el carrito
  const comboAsGame: GameSummary = {
    id: props.combo.id,
    nombre: props.combo.nombre,
    foto: props.combo.foto,
    version: props.combo.version,
    precios: props.combo.precios || {
      ps4Principal: precioLegacy.value,
      ps4Secundaria: precioLegacy.value,
      ps5Principal: precioLegacy.value,
      ps5Secundaria: precioLegacy.value,
      ps4PrincipalCOP: 0,
      ps4SecundariaCOP: 0,
      ps5PrincipalCOP: 0,
      ps5SecundariaCOP: 0
    },
    tipoPromocion: props.combo.tipoPromocion || 'ninguna',
    isOffert: props.combo.isOffert || false,
    descuento: props.combo.descuento || 0,
    stockAccounts: props.combo.stockAccounts || 0,
    stockByAccountType: props.combo.stockByAccountType,
    totalCorreos: props.combo.totalCorreos,
    correos: props.combo.correos || [],
    costo: precioLegacy.value,
    activo: props.combo.activo !== false
  }

  if (isInCart.value) {
    cartStore.updateQuantity(props.combo.id, currentQuantity.value + 1, selectedAccountType.value)
  } else {
    cartStore.addToCart(comboAsGame, 1, selectedAccountType.value)
  }
}

const handleShowInfo = (): void => {
  emit('showInfo', props.combo)
}
</script>

<template>
  <div 
    class="card bg-base-100 shadow-lg hover:shadow-2xl relative overflow-hidden group border border-white/10 transition-all duration-300 flex flex-col h-full hover:-translate-y-2"
  >
    <!-- Imagen del combo -->
    <div class="relative bg-base-300 overflow-hidden" style="aspect-ratio: 446 / 537;">
      <figure class="relative w-full h-full origin-center scale-100 sm:scale-90">
        <img 
          v-if="combo.foto" 
          :src="combo.foto" 
          :alt="combo.nombre"
          class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          loading="lazy"
        />
        <div v-else class="w-full h-full flex items-center justify-center">
          <Package :size="64" class="opacity-20" />
        </div>
      </figure>

      <!-- Badge de descuento - Esquina superior izquierda -->
      <div 
        v-if="combo.descuento && combo.descuento > 0" 
        class="absolute top-3 left-3 z-20 bg-gradient-to-r from-orange-500 to-red-600 text-white font-black px-3 py-1.5 rounded-lg shadow-xl text-sm"
      >
        -{{ combo.descuento }}%
      </div>

      <!-- Badge de tipo de promoción - Esquina superior derecha -->
      <div 
        v-if="combo.tipoPromocion === 'oferta' || combo.isOffert"
        class="absolute top-3 right-3 z-20 bg-red-600 text-white font-bold px-3 py-1 rounded-lg shadow-xl text-xs uppercase tracking-wider"
      >
        Oferta
      </div>
      <div 
        v-else-if="combo.tipoPromocion === 'promocion'"
        class="absolute top-3 right-3 z-20 bg-yellow-500 text-black font-bold px-3 py-1 rounded-lg shadow-xl text-xs uppercase tracking-wider"
      >
        Promo
      </div>

      <!-- Overlay gradient -->
      <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
    </div>

    <!-- Contenido de la card -->
    <div class="card-body p-2 sm:p-4 gap-0 space-y-1.5 sm:space-y-3 flex-grow flex flex-col">
      <!-- Plataforma -->
      <div class="flex items-center gap-2">
        <div class="badge badge-xs sm:badge-sm bg-primary/20 text-primary border-primary/30 font-semibold">
          {{ combo.version }}
        </div>
        <div v-if="combo.totalCorreos" class="hidden sm:block text-xs text-base-content/50">
          {{ combo.totalCorreos }} disponibles
        </div>
      </div>

      <!-- Título del combo -->
      <h3 class="text-xs sm:text-base font-bold text-white leading-tight line-clamp-2 min-h-[2rem] sm:min-h-[2.5rem]">
        {{ combo.nombre }}
      </h3>

      <!-- Botón Info (debajo del nombre) -->
      <button
        type="button"
        @click="handleShowInfo"
        class="btn btn-ghost btn-xs sm:btn-sm w-full gap-1 sm:gap-2 border border-white/20 hover:bg-base-300 hover:border-primary/50 transition-all"
      >
        <Info :size="14" />
        <span>Ver Información</span>
      </button>

      <!-- Selector de tipo de cuenta (deshabilitado si no hay stock de ese tipo) -->
      <div v-if="showAddToCart && allAccountTypesByVersion.length > 0">
        <div class="grid grid-cols-2 sm:grid-cols-1 gap-1">
          <button
            v-for="type in allAccountTypesByVersion"
            :key="type"
            type="button"
            @click="selectedAccountType = type"
            :disabled="!isTypeAvailable(type)"
            :class="[
              'w-full px-1.5 py-1 sm:px-3 sm:py-2 rounded-md text-[11px] sm:text-sm font-bold transition-all duration-200 border text-center sm:text-left touch-manipulation',
              !isTypeAvailable(type)
                ? 'bg-base-300 text-base-content/40 border-base-300 cursor-not-allowed opacity-60 line-through sm:no-underline'
                : selectedAccountType === type
                  ? 'bg-primary text-white border-primary shadow-md sm:scale-[1.02] active:scale-[0.98]'
                  : 'bg-base-200 text-base-content/60 border-base-300 hover:bg-base-300 hover:border-primary/30 active:scale-[0.98]'
            ]"
            :title="!isTypeAvailable(type) ? `${type} - Sin disponibilidad` : type"
            :aria-label="!isTypeAvailable(type) ? `${type} - Sin disponibilidad` : type"
          >
            <span class="sm:hidden">{{ getShortLabel(type) }}</span>
            <span class="hidden sm:inline">{{ type }}</span>
          </button>
        </div>
      </div>

      <!-- Precio y botón agregar -->
      <div class="space-y-1.5 sm:space-y-3 pt-1.5 sm:pt-2 border-t border-white/10 mt-auto">
        <!-- Precio -->
        <div class="flex flex-col">
          <span class="hidden sm:inline text-xs text-base-content/50 mb-1">Precio del Combo</span>
          <div class="flex items-baseline gap-1.5 sm:gap-2">
            <span class="text-lg sm:text-2xl font-black text-white">
              {{ formatearPrecio(precioCombo) }}
            </span>
            <span
              v-if="combo.descuento && combo.descuento > 0"
              class="text-xs sm:text-sm text-base-content/40 line-through"
            >
              {{ formatearPrecio(precioOriginal) }}
            </span>
          </div>
          <div
            v-if="combo.descuento && combo.descuento > 0"
            class="text-[10px] sm:text-xs text-success font-semibold mt-0.5 sm:mt-1"
          >
            {{ combo.descuento }}% de descuento
          </div>
        </div>

        <!-- Indicador de carrito (si está en el carrito) -->
        <div
          v-if="isInCart"
          class="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs bg-success/10 text-success px-2 py-1 sm:px-3 sm:py-2 rounded-md sm:rounded-lg border border-success/30"
        >
          <Check :size="12" :stroke-width="3" />
          <span class="font-bold">{{ currentQuantity }} en el carrito</span>
        </div>

        <!-- Botón agregar al carrito (solo si hay stock del tipo) -->
        <button
          v-if="showAddToCart && puedeAgregar"
          type="button"
          @click="handleAddToCart"
          :class="[
            'group relative w-full font-bold text-xs sm:text-sm h-9 sm:h-12 border-none shadow-lg hover:shadow-2xl transition-all duration-300 rounded-lg sm:rounded-xl overflow-hidden flex items-center justify-center gap-1.5 sm:gap-2 touch-manipulation',
            isInCart
              ? 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white hover:scale-[1.02] active:scale-[0.98]'
              : 'bg-gradient-to-r from-yellow-400 via-yellow-500 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-black hover:scale-[1.02] active:scale-[0.98]'
          ]"
        >
          <div
            :class="[
              'absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent translate-x-[-200%] group-hover:translate-x-[200%] transition-transform duration-700',
              isInCart ? 'via-white/20' : 'via-white/40'
            ]"
          ></div>

          <ShoppingCart :size="16" :stroke-width="2.5" class="relative z-10 sm:w-[18px] sm:h-[18px]" />
          <span class="relative z-10 sm:hidden">{{ isInCart ? 'Otra' : 'Añadir' }}</span>
          <span class="relative z-10 hidden sm:inline">{{ isInCart ? 'Agregar otra' : 'Añadir al carrito' }}</span>
        </button>

        <!-- Sin stock -->
        <div
          v-if="showAddToCart && !puedeAgregar"
          class="w-full text-center text-[10px] sm:text-xs text-base-content/60 py-1.5 sm:py-3 px-3 sm:px-4 bg-base-200 rounded-md sm:rounded-lg border border-base-300"
        >
          Sin disponibilidad
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>

