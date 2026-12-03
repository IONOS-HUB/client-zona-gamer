<script setup lang="ts">
import { onMounted, onUnmounted, computed, ref } from 'vue'
import { MessageCircle, Gamepad2, Star, ExternalLink } from 'lucide-vue-next'
import { useCartStore } from '@/stores/cart'
import type { GameSummary } from '@/types/game'
import { getAvailableAccountTypes } from '@/composables/useAccountTypeSelection'

interface Props {
  games: GameSummary[]
}

const props = defineProps<Props>()
const cartStore = useCartStore()

// Referencias a las columnas del masonry
const columnRefs = ref<(HTMLElement | null)[]>([])
let scrollIntervals: (number | null)[] = []
let reorderInterval: number | null = null
const shuffledGames = ref<GameSummary[]>([])

// Estado reactivo para detectar el tamaño de pantalla
const isMobileScreen = ref(false)

// Función para detectar si estamos en móvil/tablet (vertical) y reiniciar scroll si cambia
const checkMobileScreen = () => {
  const wasMobile = isMobileScreen.value
  // Tablet (hasta 1024px) también usa layout vertical
  isMobileScreen.value = window.innerWidth <= 1024
  
  // Si cambió el tamaño de pantalla, reiniciar el scroll
  if (wasMobile !== isMobileScreen.value) {
    stopAutoScroll()
    // Limpiar referencias para reiniciar correctamente
    columnRefs.value = []
    setTimeout(() => {
      startAutoScroll()
    }, 200)
  }
}

// Inicializar estado de pantalla
if (typeof window !== 'undefined') {
  checkMobileScreen()
  window.addEventListener('resize', checkMobileScreen)
}

// Obtener juegos limitados para el masonry (optimización: máximo 12 juegos)
const allFeaturedGames = computed(() => {
  const filtered = props.games.filter(game => game.activo !== false && game.foto)
  // Limitar a 12 juegos máximo para mejor rendimiento
  const maxGames = 12
  if (filtered.length === 0) return []
  
  // Si hay menos juegos, los repetimos hasta llegar al máximo
  if (filtered.length < maxGames) {
    const repeated: GameSummary[] = []
    while (repeated.length < maxGames) {
      repeated.push(...filtered)
    }
    return repeated.slice(0, maxGames)
  }
  
  // Si hay muchos juegos, solo tomar los primeros 12
  return filtered.slice(0, maxGames)
})

// Función para mezclar array aleatoriamente (Fisher-Yates)
const shuffleArray = (array: GameSummary[]): GameSummary[] => {
  const shuffled = array.filter((game): game is GameSummary => game !== undefined && game !== null)
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = shuffled[i]
    if (temp && shuffled[j]) {
      shuffled[i] = shuffled[j]
      shuffled[j] = temp
    }
  }
  return shuffled
}

// Reordenar juegos periódicamente
const reorderGames = () => {
  if (allFeaturedGames.value.length > 0) {
    // Reiniciar scroll antes de reordenar para evitar saltos
    stopAutoScroll()
    shuffledGames.value = shuffleArray(allFeaturedGames.value)
    // Reiniciar scroll después de reordenar
    setTimeout(() => {
      startAutoScroll()
    }, 300)
  }
}

// Crear columnas para masonry con diferentes alturas y duplicar contenido para loop infinito
const masonryColumns = computed(() => {
  const games = shuffledGames.value.length > 0 ? shuffledGames.value : allFeaturedGames.value
  if (games.length === 0) return [[], [], []]
  
  // Usar estado reactivo para dividir en 2 columnas (móvil/tablet) o 3 columnas (desktop)
  // Tablet (hasta 1024px) también usa 2 columnas verticales
  const numColumns = isMobileScreen.value ? 2 : 3
  
  // Dividir en columnas según el tamaño de pantalla
  const columns: GameSummary[][] = Array(numColumns).fill(null).map(() => [])
  
  games.forEach((game, index) => {
    if (game) {
      const columnIndex = index % numColumns
      if (columnIndex >= 0 && columnIndex < columns.length) {
        columns[columnIndex]?.push(game)
      }
    }
  })
  
  // Duplicar cada columna 10 veces para crear efecto de loop verdaderamente infinito
  // 10 veces es suficiente para scroll infinito perfecto sin cortes visibles
  return columns.map(column => {
    if (column.length === 0) return []
    // Duplicar 10 veces para un loop infinito más robusto y fluido
    // Esto asegura que nunca se vea el final del contenido
    const duplicated: GameSummary[] = []
    for (let i = 0; i < 10; i++) {
      duplicated.push(...column)
    }
    return duplicated
  })
})

// Estado de pausa para cada columna
const isPaused = ref(false)

// Carrusel horizontal para móvil con scroll infinito suave
const carouselPosition = ref(0)
const isCarouselPaused = ref(false)
let carouselAnimationId: number | null = null

// Juegos duplicados para loop infinito en móvil
const infiniteCarouselGames = computed(() => {
  if (allFeaturedGames.value.length === 0) return []
  // Duplicar 4 veces para scroll infinito suave
  return [
    ...allFeaturedGames.value,
    ...allFeaturedGames.value,
    ...allFeaturedGames.value,
    ...allFeaturedGames.value
  ]
})

// Iniciar carrusel horizontal para móvil con scroll continuo
const startCarousel = () => {
  if (allFeaturedGames.value.length === 0) return
  
  const scrollSpeed = 0.3 // píxeles por frame
  const originalSetWidth = allFeaturedGames.value.length * 100 // Ancho de un set completo en %
  
  const animate = () => {
    if (!isCarouselPaused.value) {
      carouselPosition.value += scrollSpeed
      
      // Loop infinito: cuando llegamos al final de un conjunto, reiniciamos
      if (carouselPosition.value >= originalSetWidth) {
        carouselPosition.value = carouselPosition.value - originalSetWidth
      }
    }
    
    carouselAnimationId = requestAnimationFrame(animate)
  }
  
  carouselAnimationId = requestAnimationFrame(animate)
}

// Pausar carrusel
const pauseCarousel = () => {
  isCarouselPaused.value = true
}

// Reanudar carrusel
const resumeCarousel = () => {
  isCarouselPaused.value = false
}

// Detener carrusel
const stopCarousel = () => {
  if (carouselAnimationId) {
    cancelAnimationFrame(carouselAnimationId)
    carouselAnimationId = null
  }
}

// Auto-scroll independiente para cada columna (ascensor) - Scroll infinito mejorado
// Funciona tanto en móvil/tablet (vertical, sin rotación) como en desktop (diagonal, con rotación)
const startAutoScroll = () => {
  // Velocidad más suave para móvil/tablet
  const isMobile = isMobileScreen.value // Incluye tablet (hasta 1024px)
  const scrollSpeed = isMobile ? 0.4 : 0.5 // píxeles por frame - velocidad constante
  // Direcciones alternadas: 
  // - Móvil/Tablet (vertical): 2 columnas con direcciones [1, -1] (abajo, arriba)
  // - Desktop (diagonal): 3 columnas con direcciones [1, -1, 1] (abajo, arriba, abajo)
  const numColumns = isMobile ? 2 : 3
  const scrollDirections = isMobile ? [1, -1] : [1, -1, 1]
  
  // Esperar un momento para que el DOM esté completamente renderizado
  setTimeout(() => {
    columnRefs.value.forEach((column, index) => {
      if (!column) return
      
      let scrollPosition = 0
      const direction = scrollDirections[index] || 1
      const columnContent = column.querySelector('.masonry-column-content') as HTMLElement
      
      if (!columnContent) return
      
      // Esperar a que los items se rendericen
      const initScroll = () => {
        const maxRetries = 20
        let retries = 0
        
        const checkReady = () => {
          const items = columnContent.querySelectorAll('.masonry-item')
          
          if (items.length === 0) {
            if (retries < maxRetries) {
              retries++
              setTimeout(checkReady, 100)
            }
            return
          }
          
          // Verificar que los items tengan altura
          const firstItem = items[0] as HTMLElement
          if (!firstItem || firstItem.offsetHeight === 0) {
            if (retries < maxRetries) {
              retries++
              setTimeout(checkReady, 100)
            }
            return
          }
          
          // Calcular altura de UN conjunto (dividido por 10 porque duplicamos 10 veces)
          const itemsPerSet = Math.floor(items.length / 10)
          if (itemsPerSet === 0) {
            if (retries < maxRetries) {
              retries++
              setTimeout(checkReady, 100)
            }
            return
          }
          
          let setHeight = 0
          // Gap ajustado según el tamaño de pantalla
          // En móvil el masonry es vertical (gap: 0.5rem = 8px), en desktop es diagonal (gap: 0.75rem = 12px)
          // Obtener el gap real del CSS calculado
          const computedStyle = window.getComputedStyle(columnContent)
          const gapValue = computedStyle.gap || computedStyle.rowGap
          let gap = 0
          if (gapValue) {
            // Convertir rem o px a píxeles
            if (gapValue.includes('rem')) {
              const remValue = parseFloat(gapValue)
              gap = remValue * parseFloat(getComputedStyle(document.documentElement).fontSize)
            } else if (gapValue.includes('px')) {
              gap = parseFloat(gapValue)
            } else {
              // Fallback: usar valores por defecto
              gap = isMobile ? 8 : 12
            }
          } else {
            // Fallback: usar valores por defecto según el tamaño de pantalla
            gap = isMobile ? 8 : 12
          }
          
          for (let i = 0; i < itemsPerSet; i++) {
            const item = items[i] as HTMLElement
            if (item && item.offsetHeight > 0) {
              setHeight += item.offsetHeight
              // Solo agregar gap si no es el último item
              if (i < itemsPerSet - 1) {
                setHeight += gap
              }
            }
          }
          
          // Asegurar que setHeight tenga un valor mínimo válido
          if (setHeight === 0) {
            // Si no hay altura calculada, usar una estimación basada en el primer item
            const firstItem = items[0] as HTMLElement
            if (firstItem && firstItem.offsetHeight > 0) {
              setHeight = (firstItem.offsetHeight + gap) * itemsPerSet
            }
          }
          
          if (setHeight === 0) {
            if (retries < maxRetries) {
              retries++
              setTimeout(checkReady, 100)
            }
            return
          }
          
          // Asegurar que el contenido tenga suficiente altura para evitar cortes
          const columnHeight = column.offsetHeight
          const minContentHeight = columnHeight * 5 // Al menos 5 veces la altura visible para móvil
          
          // Verificar altura real del contenido
          const actualContentHeight = columnContent.scrollHeight
          
          // Verificar que tenemos suficiente contenido para el loop infinito
          // Si el contenido es muy corto, necesitamos asegurar que el setHeight sea correcto
          if (setHeight === 0 || itemsPerSet === 0) {
            if (retries < maxRetries) {
              retries++
              setTimeout(checkReady, 100)
            }
            return
          }
          
          
          // Calcular altura total del contenido duplicado (10 veces)
          const totalContentHeight = setHeight * 10
          
          // Iniciar desde el medio del contenido para permitir scroll en ambas direcciones
          // Esto asegura que siempre haya contenido visible arriba y abajo
          // Empezar en el medio de las 10 duplicaciones
          const initialPosition = setHeight * 5 // Medio del contenido total
          scrollPosition = initialPosition
          
          // Función de animación con loop infinito perfecto y suave
          const animate = () => {
            if (!isPaused.value && column && columnContent) {
              scrollPosition += scrollSpeed * direction
              
              // Loop infinito perfecto usando módulo con setHeight
              // Como el contenido está duplicado 10 veces de forma continua,
              // podemos hacer loop simplemente usando módulo con setHeight
              // Esto asegura que cuando llegamos al final de un conjunto,
              // el siguiente conjunto idéntico está justo después visualmente
              
              // Normalizar scrollPosition usando módulo para crear loop infinito
              // El módulo asegura que siempre estemos dentro del rango [0, setHeight)
              // pero el contenido duplicado permite que visualmente sea infinito
              
              if (direction > 0) {
                // Scroll hacia abajo (positivo)
                // Cuando scrollPosition >= setHeight, resetear usando módulo
                // Esto crea un loop continuo porque el contenido está duplicado
                if (scrollPosition >= setHeight) {
                  scrollPosition = scrollPosition % setHeight
                  // Si el módulo da 0, mantener un valor mínimo para evitar saltos
                  if (scrollPosition === 0 && scrollSpeed > 0) {
                    scrollPosition = 0.01
                  }
                }
              } else {
                // Scroll hacia arriba (negativo)
                // Cuando scrollPosition es negativo, significa que hemos pasado el inicio
                // Necesitamos saltar al final del conjunto para continuar el loop
                if (scrollPosition < 0) {
                  // Calcular cuánto nos pasamos y ajustar al final del conjunto
                  const overflow = Math.abs(scrollPosition)
                  scrollPosition = setHeight - (overflow % setHeight)
                  // Si el módulo da 0, usar un valor cercano al final
                  if (scrollPosition >= setHeight) {
                    scrollPosition = setHeight - 0.01
                  }
                } else if (scrollPosition >= setHeight) {
                  // Por si acaso, también manejar el caso cuando es mayor
                  scrollPosition = scrollPosition % setHeight
                }
              }
              
              // Asegurar que scrollPosition esté siempre en el rango válido
              // Esto previene espacios vacíos
              if (scrollPosition < 0) {
                scrollPosition = setHeight + scrollPosition
              } else if (scrollPosition >= setHeight) {
                scrollPosition = scrollPosition % setHeight
              }
              
              // Aplicar transformación - usar negativo para scroll hacia abajo
              // translateY negativo mueve el contenido hacia arriba, creando scroll hacia abajo
              // Usar scrollPosition directamente ya que el contenido está duplicado 10 veces
              // Esto crea la ilusión de scroll infinito
              const translateY = -scrollPosition
              columnContent.style.transform = `translateY(${translateY}px)`
            }
            
            // Siempre continuar el loop
            const animId = requestAnimationFrame(animate)
            scrollIntervals[index] = animId
          }
          
          // Aplicar posición inicial
          columnContent.style.transform = `translateY(${-initialPosition}px)`
          
          // Iniciar animación después de un pequeño delay para asegurar que el DOM esté listo
          setTimeout(() => {
            animate()
          }, 100)
        }
        
        setTimeout(checkReady, 500)
      }
      
      initScroll()
    })
  }, 200)
}

// Pausar scroll al hacer hover
const pauseScroll = () => {
  isPaused.value = true
}

// Reanudar scroll al salir del hover
const resumeScroll = () => {
  isPaused.value = false
}

// Detener auto-scroll
const stopAutoScroll = () => {
  scrollIntervals.forEach((animationFrameId) => {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId as unknown as number)
    }
  })
  scrollIntervals = []
}

const handleWhatsApp = () => {
  const mensaje = '¡Hola! Me gustaría obtener información sobre sus juegos disponibles.'
  const numeroWhatsApp = '593998480376'
  const urlWhatsApp = `https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(mensaje)}`
  window.open(urlWhatsApp, '_blank')
}

const handleExploreCatalog = () => {
  window.location.href = '/ver-mas'
}

const CATALOGO_DRIVE_URL =
  'https://drive.google.com/drive/folders/15J9ddKECVPWHcO9Vh38HXLJ8z-GsCUWy'

const handleOpenDriveCatalog = () => {
  window.open(CATALOGO_DRIVE_URL, '_blank', 'noopener,noreferrer')
}

const handleAddToCart = (game: GameSummary | undefined) => {
  if (!game) return

  // Agregar con el primer tipo de cuenta que tenga stock; si no hay ninguno,
  // llevar al catálogo en vez de agregar un tipo inexistente
  const tipo = getAvailableAccountTypes(game)[0]
  if (!tipo) {
    handleExploreCatalog()
    return
  }
  cartStore.addToCart(game, 1, tipo)
}

// Handler para resize
let resizeHandler: (() => void) | null = null

onMounted(() => {
  // Inicializar con juegos mezclados
  reorderGames()
  
  // Reordenar juegos cada 15 segundos
  reorderInterval = window.setInterval(() => {
    reorderGames()
  }, 15000)
  
  // Iniciar auto-scroll después de un pequeño delay para que el DOM esté listo
  setTimeout(() => {
    // Iniciar masonry en todas las pantallas (móvil, tablet y desktop)
    startAutoScroll()
  }, 500)
  
  // Escuchar cambios de tamaño de ventana con debounce
  let resizeTimeout: number | null = null
  resizeHandler = () => {
    // Debounce para evitar múltiples reinicios
    if (resizeTimeout) {
      clearTimeout(resizeTimeout)
    }
    resizeTimeout = window.setTimeout(() => {
      // Reiniciar scroll en cambios de tamaño
      stopAutoScroll()
      // Limpiar referencias para reiniciar correctamente
      columnRefs.value = []
      setTimeout(() => {
        startAutoScroll()
      }, 200)
    }, 250)
  }
  
  window.addEventListener('resize', resizeHandler)
})

onUnmounted(() => {
  stopAutoScroll()
  if (reorderInterval) {
    clearInterval(reorderInterval)
    reorderInterval = null
  }
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler)
    resizeHandler = null
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', checkMobileScreen)
  }
})
</script>

<template>
  <section class="relative min-h-screen flex items-center overflow-hidden bg-linear-gradient(to bottom, #1a1a1a, #2a2a2a) py-20 md:py-0" style="min-height: 100vh; min-height: 100dvh;">
    <!-- Fondo animado gamer -->
    <div class="absolute inset-0 overflow-hidden pointer-events-none">
      <!-- Gradientes de fondo -->
      <div class="absolute top-0 right-0 w-64 h-64 md:w-96 md:h-96 bg-error/10 rounded-full blur-3xl animate-pulse"></div>
      <div class="absolute bottom-0 left-0 w-64 h-64 md:w-96 md:h-96 bg-primary/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
      <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-linear-gradient(to right, transparent, #ef4444/5, transparent)"></div>
      
      <!-- Elementos gamer animados (ocultos en móvil) -->
      <div class="hidden md:block absolute top-20 right-20 w-32 h-32 opacity-10 animate-float">
        <svg viewBox="0 0 24 24" fill="currentColor" class="text-error">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
        </svg>
      </div>
      <div class="hidden md:block absolute bottom-32 right-40 w-24 h-24 opacity-10 animate-float-delayed">
        <svg viewBox="0 0 24 24" fill="currentColor" class="text-warning">
          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
        </svg>
      </div>
      <div class="hidden md:block absolute top-40 left-20 w-20 h-20 opacity-10 animate-spin-slow">
        <svg viewBox="0 0 24 24" fill="currentColor" class="text-primary">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/>
        </svg>
      </div>
      
      <!-- Grid pattern -->
      <div class="absolute inset-0 opacity-5" style="background-image: linear-gradient(#ef4444 1px, transparent 1px), linear-gradient(90deg, #ef4444 1px, transparent 1px); background-size: 50px 50px;"></div>
    </div>

    <div class="container mx-auto px-4 md:px-6 relative z-10 py-8 md:py-0">
      <div class="grid lg:grid-cols-2 gap-6 md:gap-8 lg:gap-12 items-center">
        <!-- Lado Izquierdo: Contenido -->
        <div class="space-y-6 md:space-y-8 animate-fadeInLeft text-center lg:text-left">
         

          <!-- Título Principal -->
          <div class="space-y-2 sm:space-y-3 md:space-y-4 pt-32">
            <h1 class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-black leading-tight">
              <span class="text-white">Tu Tienda</span>
              <br />
              <span class="text-gradient-hero font-bold">Gamer</span>
              <br />
              <span class="text-white">De Confianza</span>
            </h1>
            <p class="text-sm sm:text-base md:text-lg lg:text-xl text-base-content/70 max-w-xl mx-auto lg:mx-0">
              Encuentra los mejores juegos para PlayStation 4 y 5. 
              <br class="hidden sm:block" />
              Cuentas verificadas, entrega inmediata y los mejores precios del mercado.
            </p>
          </div>

          <!-- Estadísticas -->
          <div class="flex flex-wrap justify-center lg:justify-start gap-3 sm:gap-4 md:gap-6">
            <div class="flex items-center gap-2 sm:gap-3 bg-base-100/30 backdrop-blur-sm px-3 sm:px-4 py-2 sm:py-3 rounded-xl">
              <div class="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 rounded-full bg-error/20 flex items-center justify-center shrink-0">
                <Gamepad2 :size="18" class="text-error sm:w-5 sm:h-5 md:w-6 md:h-6" />
              </div>
              <div>
                <p class="text-lg sm:text-xl md:text-2xl font-bold text-white">{{ games.length }}+</p>
                <p class="text-xs text-base-content/60">Juegos Disponibles</p>
              </div>
            </div>
            <div class="flex items-center gap-2 sm:gap-3 bg-base-100/30 backdrop-blur-sm px-3 sm:px-4 py-2 sm:py-3 rounded-xl">
              <div class="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 rounded-full bg-warning/20 flex items-center justify-center shrink-0">
                <Star :size="18" class="text-warning sm:w-5 sm:h-5 md:w-6 md:h-6" />
              </div>
              <div>
                <p class="text-lg sm:text-xl md:text-2xl font-bold text-white">100%</p>
                <p class="text-xs text-base-content/60">Verificado</p>
              </div>
            </div>
          </div>

          <!-- CTAs -->
          <div class="flex flex-col sm:flex-row gap-2 sm:gap-3 md:gap-4 max-w-lg mx-auto lg:mx-0">
            <button 
              @click="handleWhatsApp"
              class="btn btn-success btn-sm sm:btn-md md:btn-lg gap-2 text-white shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
            >
              <MessageCircle :size="18" class="sm:w-5 sm:h-5 md:w-6 md:h-6" />
              <span class="text-xs sm:text-sm md:text-base">Contactar por WhatsApp</span>
            </button>
            <button 
              @click="handleExploreCatalog"
              class="btn btn-outline btn-sm sm:btn-md md:btn-lg gap-2 hover:btn-error transition-all duration-300"
            >
              <Gamepad2 :size="18" class="sm:w-5 sm:h-5 md:w-6 md:h-6" />
              <span class="text-xs sm:text-sm md:text-base">Explorar Catálogo</span>
            </button>
          </div>

          <!-- Catálogos Drive -->
          <div class="flex flex-col sm:flex-row gap-2 sm:gap-3 md:gap-4 max-w-lg mx-auto lg:mx-0">
            <button
              type="button"
              @click="handleOpenDriveCatalog"
              class="btn btn-sm sm:btn-md md:btn-lg gap-2 text-white shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 border-0 bg-orange-500 hover:bg-orange-600"
            >
              <ExternalLink :size="18" class="sm:w-5 sm:h-5 md:w-6 md:h-6" />
              <span class="text-xs sm:text-sm md:text-base">Catálogo PS4 y PS5</span>
            </button>
            <button
              type="button"
              @click="handleOpenDriveCatalog"
              class="btn btn-sm sm:btn-md md:btn-lg gap-2 text-white shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 border-0 bg-orange-500 hover:bg-orange-600"
            >
              <ExternalLink :size="18" class="sm:w-5 sm:h-5 md:w-6 md:h-6" />
              <span class="text-xs sm:text-sm md:text-base">Combos PS4 y PS5</span>
            </button>
          </div>
        </div>

          <!-- Lado Derecho: Masonry Grid (Todas las pantallas) -->
        <div class="relative h-[400px] sm:h-[450px] md:h-[500px] lg:h-[600px] xl:h-[700px] animate-fadeInRight mt-8 lg:mt-0 overflow-hidden" v-if="allFeaturedGames.length > 0">
          <!-- Masonry para todas las pantallas -->
          <div 
            class="masonry-container-wrapper h-full w-full overflow-hidden"
            @mouseenter="pauseScroll"
            @mouseleave="resumeScroll"
            @touchstart="pauseScroll"
            @touchend="resumeScroll"
          >
            <div class="masonry-container h-full">
            <template v-for="(column, colIndex) in masonryColumns" :key="`column-${isMobileScreen ? 'mobile' : 'desktop'}-${colIndex}`">
            <div 
              v-if="column && column.length > 0"
              :ref="(el) => { 
                if (el) {
                  columnRefs[colIndex] = el as HTMLElement
                }
              }"
              class="masonry-column-wrapper"
            >
              <div class="masonry-column-content">
                <div
                  v-for="(game, gameIndex) in column"
                  :key="`${game.id}-${gameIndex}`"
                  class="masonry-item"
                  :style="{ 
                    animationDelay: `${(colIndex * 0.2) + (gameIndex * 0.1)}s`
                  }"
                >
                <div class="relative w-full group cursor-pointer" @click="handleAddToCart(game)">
                  <!-- Imagen -->
                  <div class="relative w-full overflow-hidden rounded-lg sm:rounded-xl">
                    <img 
                      v-if="game?.foto"
                      :src="game.foto" 
                      :alt="game.nombre"
                      class="w-full h-auto object-contain transform group-hover:scale-105 transition-transform duration-500"
                    />
                    <!-- Overlay con gradiente -->
                    <div class="absolute inset-0 bg-linear-gradient(to top, rgba(0,0,0,0.8), transparent) opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    
                    <!-- Badge de oferta -->
                    <div 
                      v-if="game?.descuento && game.descuento > 0"
                      class="absolute top-2 right-2 z-10 bg-error text-white px-2 py-1 rounded-full font-bold text-xs shadow-lg"
                    >
                      -{{ game.descuento }}%
                    </div>
                    
                    <!-- Información en hover -->
                    <div class="absolute bottom-0 left-0 right-0 p-3 sm:p-4 transform translate-y-full group-hover:translate-y-0 transition-transform duration-300">
                      <h3 class="text-sm sm:text-base font-bold text-white mb-1 line-clamp-2">{{ game.nombre }}</h3>
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="badge badge-error badge-xs sm:badge-sm">{{ game.version }}</span>
                        <span v-if="game?.tipoPromocion && game.tipoPromocion !== 'ninguna'" class="badge badge-warning badge-xs sm:badge-sm">
                          {{ game.tipoPromocion }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              </div>
            </div>
            </template>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.text-gradient-hero {
  background: linear-gradient(135deg, #ef4444 0%, #f97316 50%, #eab308 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  animation: gradient-shift 3s ease infinite;
  background-size: 200% 200%;
}

@keyframes gradient-shift {
  0%, 100% {
    background-position: 0% 50%;
  }
  50% {
    background-position: 100% 50%;
  }
}

.animate-fadeInLeft {
  animation: fadeInLeft 0.8s ease-out;
}

.animate-fadeInRight {
  animation: fadeInRight 0.8s ease-out;
}

@keyframes fadeInLeft {
  from {
    opacity: 0;
    transform: translateX(-50px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes fadeInRight {
  from {
    opacity: 0;
    transform: translateX(50px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

/* Responsive animation adjustments */
@media (max-width: 640px) {
  @keyframes fadeInLeft {
    from {
      opacity: 0;
      transform: translateX(-20px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @keyframes fadeInRight {
    from {
      opacity: 0;
      transform: translateX(20px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }
}

.line-clamp-2 {
  display: -webkit-box;
  line-clamp: 2;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Animaciones para fondo gamer */
.animate-float {
  animation: float 6s ease-in-out infinite;
}

.animate-float-delayed {
  animation: float 6s ease-in-out infinite;
  animation-delay: 2s;
}

.animate-spin-slow {
  animation: spin-slow 20s linear infinite;
}

@keyframes float {
  0%, 100% {
    transform: translateY(0) rotate(0deg);
  }
  25% {
    transform: translateY(-20px) rotate(5deg);
  }
  50% {
    transform: translateY(0) rotate(0deg);
  }
  75% {
    transform: translateY(20px) rotate(-5deg);
  }
}

@keyframes spin-slow {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.delay-1000 {
  animation-delay: 1s;
}

/* Mejoras responsive adicionales */
@media (max-width: 640px) {
  section {
    min-height: 100vh;
    min-height: 100dvh; /* Dynamic viewport height for mobile */
    padding-top: 1rem;
    padding-bottom: 1rem;
  }
  
  /* Asegurar que el contenido no se corte */
  .container {
    padding-top: 1rem;
    padding-bottom: 1rem;
  }
}

/* Aspect ratio helper */
.aspect-3\/4 {
  aspect-ratio: 3 / 4;
}

/* Touch improvements for mobile */
@media (hover: none) and (pointer: coarse) {
  button:active {
    transform: scale(0.98);
  }
}

/* Masonry Layout Styles */
.masonry-container-wrapper {
  position: relative;
  overflow: hidden;
  width: 100%;
  height: 100%;
}

.masonry-container {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.75rem;
  padding: 0.5rem;
  height: 100%;
  overflow: hidden;
  /* Rotación de 45 grados para el contenedor (al otro lado) */
  transform: rotate(45deg);
  transform-origin: center center;
  /* Ajustar tamaño para compensar la rotación (√2 ≈ 1.4142) */
  width: 141.42%;
  height: 141.42%;
  position: absolute;
  left: 50%;
  top: 50%;
  margin-left: -70.71%;
  margin-top: -70.71%;
}

/* Masonry visible en todas las pantallas */

.masonry-column-wrapper {
  height: 100%;
  width: 100%;
  overflow: hidden;
  position: relative;
}

.masonry-column-content {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  transition: none; /* Sin transición para scroll continuo más suave */
  will-change: transform;
  /* El contenido se duplica múltiples veces para loop infinito verdadero */
  /* Asegurar que el contenido sea lo suficientemente largo para scroll infinito */
  /* No usar min-height, dejar que el contenido natural defina la altura */
  position: relative;
  /* Asegurar que no haya espacios vacíos */
  width: 100%;
  flex-shrink: 0;
}

.masonry-item {
  width: 100%;
  border-radius: 0.5rem;
  overflow: hidden;
  animation: fadeInUp 0.6s ease-out both;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3);
  transition: transform 0.3s ease, box-shadow 0.3s ease, opacity 0.5s ease;
  display: flex;
  flex-direction: column;
  /* Rotar cada item de vuelta a -45 grados para que se vea recto */
  transform: rotate(-45deg);
  transform-origin: center center;
}

.masonry-item:hover {
  transform: rotate(-45deg) translateY(-4px) scale(1.05);
  box-shadow: 0 10px 15px -3px rgba(239, 68, 68, 0.3);
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Scrollbar styling para masonry */
.masonry-container::-webkit-scrollbar {
  width: 6px;
}

.masonry-container::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 10px;
}

.masonry-container::-webkit-scrollbar-thumb {
  background: rgba(239, 68, 68, 0.5);
  border-radius: 10px;
}

.masonry-container::-webkit-scrollbar-thumb:hover {
  background: rgba(239, 68, 68, 0.7);
}

/* Responsive masonry - Tablet y móvil vertical (sin rotación diagonal) */
@media (max-width: 1024px) {
  .masonry-container {
    grid-template-columns: repeat(2, 1fr);
    gap: 0.5rem;
    padding: 0.5rem;
    /* Eliminar rotación diagonal en tablet/móvil - layout vertical normal */
    transform: none;
    transform-origin: initial;
    width: 100%;
    height: 100%;
    position: relative;
    left: auto;
    top: auto;
    margin-left: 0;
    margin-top: 0;
  }
  
  .masonry-item {
    /* Eliminar rotación de los items en tablet/móvil - mantener vertical */
    transform: none;
    transform-origin: initial;
    border-radius: 0.5rem;
  }
  
  .masonry-item:hover {
    /* Hover sin rotación en tablet/móvil */
    transform: translateY(-4px) scale(1.05);
  }
  
  .masonry-column-content {
    gap: 0.5rem; /* Gap normal en tablet/móvil para mejor scroll infinito */
  }
  
  /* Asegurar scroll infinito suave en tablet/móvil */
  .masonry-column-wrapper {
    overflow: hidden;
    -webkit-overflow-scrolling: touch;
    /* Asegurar que ocupe todo el espacio disponible */
    height: 100%;
    width: 100%;
  }
  
  /* Asegurar que el contenedor principal ocupe todo el espacio */
  .masonry-container-wrapper {
    height: 100%;
    width: 100%;
  }
}

/* Masonry en móvil - Ajustes adicionales solo para móvil pequeño */
@media (max-width: 767px) {
  .masonry-column-content {
    gap: 0.4rem; /* Gap más pequeño en móvil para mejor scroll infinito */
  }
  
  .masonry-item {
    border-radius: 0.375rem; /* Border radius más pequeño en móvil */
  }
}

/* Estilos adicionales para móvil ya están en el media query anterior */
</style>
