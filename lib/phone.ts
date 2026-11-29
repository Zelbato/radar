/**
 * Normaliza telefones brasileiros vindos do Google ("(11) 98765-4321").
 * Celular = 11 dígitos com DDD e o primeiro dígito do número igual a 9.
 * Só celulares viram número de WhatsApp provável; fixo pode ter WhatsApp Business,
 * mas a chance é menor, então marcamos como não confirmado.
 */
export function parseBrazilPhone(raw: string | null | undefined) {
  if (!raw) return { phone: null, whatsapp: null, is_mobile: false };
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  const is_mobile = digits.length === 11 && digits[2] === "9";
  return {
    phone: raw,
    whatsapp: digits.length >= 10 ? `55${digits}` : null,
    is_mobile,
  };
}
