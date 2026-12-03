<script setup lang="ts">
import { computed } from 'vue'
import type { GameSummary, AccountType } from '@/types/game'
import type { ComboGame } from '@/types/combo'
import { useCartStore } from '@/stores/cart'
import { useCurrency } from '@/composables/useCurrency'
import { useAccountTypeSelection } from '@/composables/useAccountTypeSelection'
import { ShoppingCart, Check } from 'lucide-vue-next'

interface Props {
  game: GameSummary
  showAddToCart?: boolean
  comboGames?: ComboGame[] // Juegos incluidos en el combo (si es un combo)
}

const props = withDefaults(defineProps<Props>(), {
  showAddToCart: true,
  comboGames: undefined
})

const isCombo = computed(() => props.comboGames !== undefined && props.comboGames.length > 0)

const cartStore = useCartStore()
const { formatPrice, getPrice } = useCurrency()
const {
  selectedAccountType,
  tieneStockDisponible,
  allAccountTypesByVersion,
  availableAccountTypes,
  isTypeAvailable
} = useAccountTypeSelection(() => props.game)

const formatearPrecio = (precio: number): string => {
  return formatPrice(precio)
}

// Obtener el precio según el tipo de cuenta seleccionado y la moneda actual
const precioActual = computed(() => {
  return getPrice(props.game.precios, selectedAccountType.value)
})

const precioConDescuento = computed(() => {
  if (props.game.descuento && props.game.descuento > 0) {
    return precioActual.value * (1 - props.game.descuento / 100)
  }
  return precioActual.value
})

const isInCart = computed(() => cartStore.isInCart(props.game.id, selectedAccountType.value))
const currentQuantity = computed(() => cartStore.getItemQuantity(props.game.id, selectedAccountType.value))

const handleAddToCart = (): void => {
  // Siempre agregar 1 unidad al carrito
  if (isInCart.value) {
    const nuevaCantidad = currentQuantity.value + 1
    cartStore.updateQuantity(props.game.id, nuevaCantidad, selectedAccountType.value)
  } else {
    cartStore.addToCart(props.game, 1, selectedAccountType.value)
  }
}

// Etiqueta corta para móvil (la plataforma ya se ve en la portada)
const getShortLabel = (type: AccountType): string => type.split(' ')[0] ?? type
</script>

<template>
  <div 
    class="card bg-base-100 shadow-lg hover:shadow-2xl relative overflow-hidden group border border-white/10 transition-all duration-300 flex flex-col h-full hover:-translate-y-2"
  >
    <!-- Imagen del juego -->
    <div class="relative bg-base-300 overflow-hidden" style="aspect-ratio: 446 / 537;">
      <figure class="relative w-full h-full origin-center scale-100 sm:scale-90">
        <img 
          v-if="game.foto" 
          :src="game.foto" 
          :alt="game.nombre"
          class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          loading="lazy"
        />
        <div v-else class="w-full h-full flex items-center justify-center">
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            class="h-16 w-16 opacity-20" 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path 
              stroke-linecap="round" 
              stroke-linejoin="round" 
              stroke-width="2" 
              d="M14 10l-2 1m0 0l-2-1m2 1v2.5M20 7l-2 1m2-1l-2-1m2 1v2.5M14 4l-2-1-2 1M4 7l2-1M4 7l2 1M4 7v2.5M12 21l-2-1m2 1l2-1m-2 1v-2.5M6 18l-2-1v-2.5M18 18l2-1v-2.5" 
            />
          </svg>
        </div>
      </figure>

      <!-- Badge de descuento - Esquina superior izquierda -->
      <div 
        v-if="game.descuento && game.descuento > 0" 
        class="absolute top-2 left-2 sm:top-3 sm:left-3 z-20 bg-gradient-to-r from-orange-500 to-red-600 text-white font-black px-2 py-1 sm:px-3 sm:py-1.5 rounded-md sm:rounded-lg shadow-xl text-xs sm:text-sm"
      >
        -{{ game.descuento }}%
      </div>

      <!-- Badge de tipo de promoción - Esquina superior derecha -->
      <div 
        v-if="game.tipoPromocion === 'oferta' || game.isOffert"
        class="absolute top-2 right-2 sm:top-3 sm:right-3 z-20 bg-red-600 text-white font-bold px-2 py-0.5 sm:px-3 sm:py-1 rounded-md sm:rounded-lg shadow-xl text-[10px] sm:text-xs uppercase tracking-wider"
      >
        Oferta
      </div>
      <div 
        v-else-if="game.tipoPromocion === 'promocion'"
        class="absolute top-2 right-2 sm:top-3 sm:right-3 z-20 bg-yellow-500 text-black font-bold px-2 py-0.5 sm:px-3 sm:py-1 rounded-md sm:rounded-lg shadow-xl text-[10px] sm:text-xs uppercase tracking-wider"
      >
        Promo
      </div>

      <!-- Overlay gradient -->
      <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
    </div>

    <!-- Contenido de la card -->
    <div class="card-body p-2 sm:p-4 gap-0 space-y-1.5 sm:space-y-3 flex-grow flex flex-col">


      <!-- Título del juego/combo -->
      <h3 class="text-xs sm:text-base font-bold text-white leading-tight line-clamp-2 min-h-[2rem] sm:min-h-[2.5rem] flex-grow">
        {{ game.nombre }}
      </h3>

      <!-- Información de juegos del combo -->
      <div v-if="isCombo" class="bg-base-300 rounded-lg p-2 sm:p-2.5 space-y-1.5 sm:space-y-2">
        <h4 class="font-bold text-[10px] sm:text-xs flex items-center gap-1.5 sm:gap-2 text-base-content/90">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5 sm:h-4 sm:w-4 text-error shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <span>{{ props.comboGames!.length }} Juego{{ props.comboGames!.length !== 1 ? 's' : '' }} Incluido{{ props.comboGames!.length !== 1 ? 's' : '' }}</span>
        </h4>
        
        <div class="space-y-1 sm:space-y-1.5 max-h-[80px] sm:max-h-[100px] overflow-y-auto custom-scrollbar-combo pr-1">
          <div
            v-for="(juego, index) in props.comboGames"
            :key="index"
            class="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs bg-base-200 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-md"
          >
            <div class="shrink-0 w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-error"></div>
            <span class="flex-1 line-clamp-1 font-medium text-base-content/90">{{ juego.nombre }}</span>
          </div>
        </div>
      </div>

      <!-- Selector de tipo de cuenta (siempre presente, deshabilitado si no hay stock de ese tipo).
           Móvil: en fila con etiqueta corta; sm+: columna con etiqueta completa -->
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

      <!-- Precio y botón -->
      <div class="space-y-1.5 sm:space-y-3 pt-1.5 sm:pt-2 border-t border-white/10">
        <!-- Precio -->
        <div class="flex flex-col">
          <span class="hidden sm:inline text-xs text-base-content/50 mb-1">Desde</span>
          <div class="flex items-baseline gap-1.5 sm:gap-2">
            <span class="text-lg sm:text-2xl font-black text-white">
              {{ formatearPrecio(precioConDescuento) }}
            </span>
            <span 
              v-if="game.descuento && game.descuento > 0" 
              class="text-xs sm:text-sm text-base-content/40 line-through"
            >
              {{ formatearPrecio(precioActual) }}
            </span>
          </div>
          <!-- Indicador de cashback o descuento -->
          <div 
            v-if="game.descuento && game.descuento > 0" 
            class="text-[10px] sm:text-xs text-success font-semibold mt-0.5 sm:mt-1"
          >
            {{ game.descuento }}% de descuento
          </div>
        </div>

        <!-- Indicador de carrito (si está en el carrito) -->
        <div 
          v-if="isInCart" 
          class="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs bg-success/10 text-success px-2 py-1 sm:px-3 sm:py-2 rounded-md sm:rounded-lg border border-success/30"
        >
          <Check :size="12" class="sm:w-3.5 sm:h-3.5" :stroke-width="3" />
          <span class="font-bold">{{ currentQuantity }} en el carrito</span>
        </div>

        <!-- Botón agregar al carrito (solo si hay stock disponible y al menos un tipo de cuenta disponible) -->
        <button 
          v-if="showAddToCart && tieneStockDisponible && availableAccountTypes.length > 0"
          @click="handleAddToCart"
          :class="[
            'group relative w-full font-bold text-xs sm:text-sm h-9 sm:h-12 border-none shadow-lg hover:shadow-2xl transition-all duration-300 rounded-lg sm:rounded-xl overflow-hidden flex items-center justify-center gap-1.5 sm:gap-2 touch-manipulation',
            isInCart 
              ? 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white hover:scale-[1.02] active:scale-[0.98]' 
              : 'bg-gradient-to-r from-yellow-400 via-yellow-500 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-black hover:scale-[1.02] active:scale-[0.98]'
          ]"
        >
          <!-- Efecto de brillo -->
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
        
        <!-- Mensaje cuando no hay stock disponible o no hay tipos de cuenta disponibles -->
        <div 
          v-if="showAddToCart && (!tieneStockDisponible || availableAccountTypes.length === 0)"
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

.line-clamp-1 {
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.custom-scrollbar-combo {
  scrollbar-width: thin;
  scrollbar-color: rgba(239, 68, 68, 0.5) transparent;
}

.custom-scrollbar-combo::-webkit-scrollbar {
  width: 4px;
}

.custom-scrollbar-combo::-webkit-scrollbar-track {
  background: transparent;
}

.custom-scrollbar-combo::-webkit-scrollbar-thumb {
  background: rgba(239, 68, 68, 0.5);
  border-radius: 10px;
}

.custom-scrollbar-combo::-webkit-scrollbar-thumb:hover {
  background: rgba(239, 68, 68, 0.7);
}

/* Animación suave para el hover */
@keyframes float {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-5px);
  }
}
</style>
