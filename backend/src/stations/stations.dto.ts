import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString, IsNumber, IsNotEmpty, Min, Max, ValidateNested,
} from 'class-validator';

export class LocationDto {
  @ApiProperty({ example: 35.68 })
  @IsNumber()
  @Min(-90) @Max(90)
  lat: number;

  @ApiProperty({ example: 139.76 })
  @IsNumber()
  @Min(-180) @Max(180)
  lon: number;
}

export class CreateStationDto {
  @ApiProperty({ example: 'st-1' })
  @IsString()
  @IsNotEmpty()
  stationId: string;

  @ApiProperty({ example: 22 })
  @IsNumber()
  @Min(0.1)
  capacityKw: number;

  @ApiProperty({ type: LocationDto })
  @ValidateNested()
  @Type(() => LocationDto)
  location: LocationDto;
}
