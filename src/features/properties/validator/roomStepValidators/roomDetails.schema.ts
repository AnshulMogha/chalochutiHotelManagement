import {
  ROOM_DESCRIPTION_MAX,
  ROOM_INVENTORY_MAX,
  ROOM_INVENTORY_MIN,
  ROOM_SIZE_MAX_SQM,
  ROOM_SIZE_MAX_SQFT,
  ROOM_SIZE_MIN,
  maxRoomSizeForUnit,
} from "../../constants/roomFieldLimits";
import { z } from "zod";

const roomDetailsSchema = z
  .object({
    roomName: z.string().min(1, "Room name is required"),
    roomType: z.string().min(1, "Room type is required"),
    roomView: z.string().min(1, "Room view is required"),
    roomSize: z.number().min(ROOM_SIZE_MIN, "Room size is required"),
    roomSizeUnit: z.enum(["SQFT", "SQM"], {
      message: "Room size unit is required",
    }),
    totalRooms: z
      .number()
      .min(
        ROOM_INVENTORY_MIN,
        "Number of rooms (inventory) is required",
      )
      .max(
        ROOM_INVENTORY_MAX,
        `Number of rooms cannot exceed ${ROOM_INVENTORY_MAX}`,
      ),
    numberOfBathrooms: z
      .number()
      .min(1, "Number of bathrooms must be at least 1"),
    description: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const sizeMax = maxRoomSizeForUnit(data.roomSizeUnit);
    if (data.roomSize > sizeMax) {
      ctx.addIssue({
        code: "custom",
        path: ["roomSize"],
        message:
          data.roomSizeUnit === "SQM"
            ? `Room size cannot exceed ${ROOM_SIZE_MAX_SQM} sqm`
            : `Room size cannot exceed ${ROOM_SIZE_MAX_SQFT} sq ft`,
      });
    }

    const descriptionLength = data.description?.length ?? 0;
    if (descriptionLength > ROOM_DESCRIPTION_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message: `Description cannot exceed ${ROOM_DESCRIPTION_MAX} characters`,
      });
    }
  });

export default roomDetailsSchema;