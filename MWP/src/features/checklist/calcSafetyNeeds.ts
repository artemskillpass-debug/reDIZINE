/**
 * Расчёт необходимого количества огнетушителей и планов эвакуации
 * на основе площади здания
 * 
 * Формулы:
 * - Огнетушители: считаем здание квадратным, периметр = 4 * sqrt(S), N_ext = max(1, ceil(периметр / 50))
 * - Планы эвакуации: N_plan = max(1, ceil( S / 200 ))
 * 
 * @param areaM2 - Площадь здания в квадратных метрах
 * @returns Объект с количеством огнетушителей и планов эвакуации
 */
export function calcSafetyNeeds(areaM2: number) {
  const S = Number(areaM2)

  if (!Number.isFinite(S) || S <= 0) {
    return { extinguishers: 0, evacuationPlans: 0 }
  }

  // Огнетушители: считаем здание квадратным
  // сторона = sqrt(S), периметр = 4 * sqrt(S)
  // N_ext = max(1, ceil(периметр / 50))
  const perimeter = 4 * Math.sqrt(S)
  const extinguishers = Math.max(1, Math.ceil(perimeter / 50))

  // Планы эвакуации: N_plan = max(1, ceil( S / 200 ))
  const evacuationPlans = Math.max(1, Math.ceil(S / 200))

  return { extinguishers, evacuationPlans }
}

