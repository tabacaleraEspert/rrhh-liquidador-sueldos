// Algoritmo de verificación del dígito verificador de CUIL/CUIT argentino.
// No requiere acceso a ARCA — es puramente matemático.
const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
const PREFIJOS_VALIDOS = new Set([20, 23, 24, 27, 30, 33, 34])

export function validarCuil(cuil: string | null | undefined): { valido: boolean; motivo?: string } {
  if (!cuil) return { valido: false, motivo: 'Sin CUIL registrado' }

  const digits = cuil.replace(/\D/g, '')
  if (digits.length !== 11) {
    return { valido: false, motivo: `Longitud inválida: tiene ${digits.length} dígitos, se esperan 11` }
  }

  const prefix = Number(digits.slice(0, 2))
  if (!PREFIJOS_VALIDOS.has(prefix)) {
    return { valido: false, motivo: `Prefijo inválido: ${prefix} (válidos: 20, 23, 24, 27, 30, 33, 34)` }
  }

  const suma = PESOS.reduce((acc, peso, i) => acc + Number(digits[i]) * peso, 0)
  const resto = suma % 11

  let digitoEsperado: number
  if (resto === 0) digitoEsperado = 0
  else if (resto === 1) digitoEsperado = 9
  else digitoEsperado = 11 - resto

  const digitoReal = Number(digits[10])
  if (digitoReal !== digitoEsperado) {
    return {
      valido: false,
      motivo: `Dígito verificador incorrecto: es ${digitoReal}, debería ser ${digitoEsperado}`,
    }
  }

  return { valido: true }
}
