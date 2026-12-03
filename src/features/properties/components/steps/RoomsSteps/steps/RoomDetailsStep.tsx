import { Plus, Minus } from "lucide-react";
import { Input, Select } from "@/components/ui";
// import { useFormContext } from "../context/useFormContext";
import { roomTypeOptions, roomViewOptions } from "../constants/roomOptions";
import { useFormContext } from "@/features/properties/context/useFormContext";


import {
  setRoomType,
  setRoomView,
  setRoomSize,
  setRoomSizeUnit,
  setRoomName,
  setTotalRooms,
  setDescription,
  setNumberOfBathrooms,
} from "@/features/properties/state/actionCreators";
import type { roomStepErrors, roomStepKeys } from "@/features/properties/types";
import {
  ROOM_DESCRIPTION_MAX,
  ROOM_INVENTORY_MAX,
  ROOM_INVENTORY_MIN,
  ROOM_SIZE_MIN,
  clampRoomInventory,
  clampRoomSize,
  maxRoomSizeForUnit,
} from "@/features/properties/constants/roomFieldLimits";

export function RoomDetailsStep({
  errors,
  resetFieldError,
  showBathroomField = true,
  showTotalRoomsField = true,
}: {
  errors: roomStepErrors;
  resetFieldError: (step: roomStepKeys, field: string) => void;
  showBathroomField?: boolean;
  showTotalRoomsField?: boolean;
}) {
  const { roomDetailsState, setRoomDetailsState } = useFormContext();
  const roomDetails = roomDetailsState.roomDetails;



  function handleRoomTypeChange(value: string) {
    if (errors.roomDetails?.roomType) {
      resetFieldError("roomDetails", "roomType");
    }
    setRoomDetailsState(setRoomType(value));
  }

  function handleRoomViewChange(value: string) {
    if (errors.roomDetails?.roomView) {
      resetFieldError("roomDetails", "roomView");
    }
    setRoomDetailsState(setRoomView(value));
  }

  function handleRoomSizeChange(value: number) {
    if (errors.roomDetails?.roomSize) {
      resetFieldError("roomDetails", "roomSize");
    }
    setRoomDetailsState(setRoomSize(value));
  }

  function handleRoomSizeInputChange(rawValue: string) {
    if (rawValue === "") {
      handleRoomSizeChange(0);
      return;
    }
    const parsed = Number(rawValue);
    if (!Number.isNaN(parsed)) {
      handleRoomSizeChange(
        clampRoomSize(parsed, roomDetails.roomSizeUnit),
      );
    }
  }

  function handleRoomSizeUnitChange(value: "SQFT" | "SQM") {
    if (errors.roomDetails?.roomSizeUnit) {
      resetFieldError("roomDetails", "roomSizeUnit");
    }
    setRoomDetailsState(setRoomSizeUnit(value));
  }

  function handleRoomNameChange(value: string) {
    if (errors.roomDetails?.roomName) {
      resetFieldError("roomDetails", "roomName");
    }
    setRoomDetailsState(setRoomName(value));
  }

  function handleDescriptionChange(value: string) {
    if (errors.roomDetails?.description) {
      resetFieldError("roomDetails", "description");
    }
    setRoomDetailsState(
      setDescription(value.slice(0, ROOM_DESCRIPTION_MAX)),
    );
  }

  function handleTotalRoomsChange(value: number) {
    if (errors.roomDetails?.totalRooms) {
      resetFieldError("roomDetails", "totalRooms");
    }
    setRoomDetailsState(setTotalRooms(value));
  }

  function handleTotalRoomsInputChange(rawValue: string) {
    if (rawValue === "") {
      handleTotalRoomsChange(0);
      return;
    }
    const parsed = Number(rawValue);
    if (!Number.isNaN(parsed)) {
      handleTotalRoomsChange(clampRoomInventory(parsed));
    }
  }

  function handleIncrementTotalRooms() {
    if (errors.roomDetails?.totalRooms) {
      resetFieldError("roomDetails", "totalRooms");
    }
    if (roomDetails.totalRooms < ROOM_INVENTORY_MAX) {
      setRoomDetailsState(setTotalRooms(roomDetails.totalRooms + 1));
    }
  }

  function handleDecrementTotalRooms() {
    if (roomDetails.totalRooms > 1) {
      if (errors.roomDetails?.totalRooms) {
        resetFieldError("roomDetails", "totalRooms");
      }
      setRoomDetailsState(setTotalRooms(roomDetails.totalRooms - 1));
    }
  }

  function handleNumberOfBathroomsChange(value: number) {
    if (value >= 1) {
      if (errors.roomDetails?.numberOfBathrooms) {
        resetFieldError("roomDetails", "numberOfBathrooms");
      }
      setRoomDetailsState(setNumberOfBathrooms(value));
    }
  }

  function handleIncrementNumberOfBathrooms() {
    if (errors.roomDetails?.numberOfBathrooms) {
      resetFieldError("roomDetails", "numberOfBathrooms");
    }
    setRoomDetailsState(setNumberOfBathrooms(roomDetails.numberOfBathrooms + 1));
  }

  function handleDecrementNumberOfBathrooms() {
    if (roomDetails.numberOfBathrooms > 1) {
      if (errors.roomDetails?.numberOfBathrooms) {
        resetFieldError("roomDetails", "numberOfBathrooms");
      }
      setRoomDetailsState(setNumberOfBathrooms(roomDetails.numberOfBathrooms - 1));
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-lg p-8">
      <div className="mb-6">
        <h3 className="text-xl font-semibold text-gray-900 mb-2">Room Details</h3>
        <p className="text-sm text-gray-500">Provide comprehensive information about your room</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Room Type */}
        <Select
          label="Room Type"
          value={roomDetails.roomType}
          error={errors.roomDetails?.roomType}
          options={roomTypeOptions}
          required
          onChange={(e) => handleRoomTypeChange(e.target.value)}
        />

        {/* Room Name */}
        <Input
          label="Room Name Shown to User"
          placeholder="e.g., Deluxe Ocean View Room"
          value={roomDetails.roomName}
          required
          error={errors.roomDetails?.roomName}
          onChange={(e) => handleRoomNameChange(e.target.value)}
        />

        {/* Room View */}
        <Select
          label="Room View"
          value={roomDetails.roomView}
          error={errors.roomDetails?.roomView}
          options={roomViewOptions}
          required
          onChange={(e) => handleRoomViewChange(e.target.value)}
        />

        {/* Room Size */}
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Room Size <span className="text-red-500">*</span>
          </label>

          <div className="flex gap-3">
            <Input
              type="number"
              placeholder="Enter room size"
              min={ROOM_SIZE_MIN}
              max={maxRoomSizeForUnit(roomDetails.roomSizeUnit)}
              value={roomDetails.roomSize > 0 ? roomDetails.roomSize : ""}
              error={errors.roomDetails?.roomSize}
              className="flex-1"
              required
              onChange={(e) => handleRoomSizeInputChange(e.target.value)}
            />

            <Select
              value={roomDetails.roomSizeUnit}
              className="w-40"
              error={errors.roomDetails?.roomSizeUnit}
              options={[
                { value: "SQFT", label: "Square Feet" },
                { value: "SQM", label: "Square Meter" },
              ]}
              onChange={(e) => {
                const unit = e.target.value as "SQFT" | "SQM";
                handleRoomSizeUnitChange(unit);
                if (roomDetails.roomSize > 0) {
                  handleRoomSizeChange(clampRoomSize(roomDetails.roomSize, unit));
                }
              }}
            />
          </div>
        </div>

        {showTotalRoomsField && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Number of Rooms (Inventory) <span className="text-red-500">*</span>
            </label>

            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                className="w-10 h-10 shrink-0 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => handleDecrementTotalRooms()}
                disabled={roomDetails.totalRooms <= ROOM_INVENTORY_MIN}
              >
                <Minus className="w-4 h-4 text-gray-600" />
              </button>

              <div className="w-24 shrink-0">
                <Input
                  type="number"
                  className="w-full text-center font-medium"
                  error={errors.roomDetails?.totalRooms}
                  min={ROOM_INVENTORY_MIN}
                  max={ROOM_INVENTORY_MAX}
                  value={roomDetails.totalRooms >= 1 ? roomDetails.totalRooms : ""}
                  onChange={(e) => handleTotalRoomsInputChange(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="w-10 h-10 shrink-0 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center justify-center transition-colors"
                onClick={() => handleIncrementTotalRooms()}
                disabled={roomDetails.totalRooms >= ROOM_INVENTORY_MAX}
              >
                <Plus className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          </div>
        )}

        {showBathroomField && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Number of Bathrooms <span className="text-red-500">*</span>
            </label>

            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                className="w-10 h-10 shrink-0 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => handleDecrementNumberOfBathrooms()}
                disabled={roomDetails.numberOfBathrooms <= 1}
              >
                <Minus className="w-4 h-4 text-gray-600" />
              </button>

              <div className="w-24 shrink-0">
                <Input
                  type="number"
                  className="w-full text-center font-medium"
                  error={errors.roomDetails?.numberOfBathrooms}
                  min={1}
                  value={roomDetails.numberOfBathrooms}
                  onChange={(e) => handleNumberOfBathroomsChange(Number(e.target.value))}
                />
              </div>

              <button
                type="button"
                className="w-10 h-10 shrink-0 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center justify-center transition-colors"
                onClick={() => handleIncrementNumberOfBathrooms()}
              >
                <Plus className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          </div>
        )}

        {/* Description */}
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Description (Optional)
          </label>

          <textarea
            rows={4}
            maxLength={ROOM_DESCRIPTION_MAX}
            value={roomDetails.description}
            placeholder="Enter a detailed description of the room, including features, amenities, and any special characteristics..."
            onChange={(e) => handleDescriptionChange(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
          />
          {errors.roomDetails?.description ? (
            <p className="mt-1 text-sm text-red-600" role="alert">
              {errors.roomDetails.description}
            </p>
          ) : null}
          <p className="mt-1 text-xs text-gray-500 text-right">
            {(roomDetails.description || "").length} of {ROOM_DESCRIPTION_MAX}
          </p>
        </div>
      </div>
    </div>
  );
}
