import { BadRequestException } from '@nestjs/common';

export function validateProductSerialInput(
  product: { reference: string; isSerialized: boolean },
  quantity: number,
  serialNumbers?: string[],
): string[] {
  const serials = (serialNumbers ?? []).map((s) => s.trim()).filter(Boolean);

  if (product.isSerialized) {
    if (serials.length !== quantity) {
      throw new BadRequestException(
        `Product ${product.reference} requires ${quantity} serial number(s), received ${serials.length}`,
      );
    }
    if (new Set(serials).size !== serials.length) {
      throw new BadRequestException(
        `Duplicate serial numbers provided for product ${product.reference}`,
      );
    }
  } else if (serials.length > 0) {
    throw new BadRequestException(
      `Product ${product.reference} is not configured for serial tracking`,
    );
  }

  return serials;
}
