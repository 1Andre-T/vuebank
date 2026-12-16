import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'

export const transferValidationSchema = toTypedSchema(
  z.object({
    fromAccountId: z.string().min(1, 'Selecciona una cuenta de origen'),
    toAccountNumber: z
      .string()
      .trim()
      .min(10, 'Ingresa un número de cuenta válido (mínimo 10 caracteres)'),
    amount: z
      .union([z.number(), z.nan()])
      .refine((val) => !Number.isNaN(val) && val > 0, 'Ingresa un monto mayor a 0'),
    concept: z
      .string()
      .trim()
      .min(3, 'El concepto debe tener al menos 3 caracteres')
      .max(80, 'El concepto no puede superar los 80 caracteres'),
  }),
)