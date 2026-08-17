import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthService } from './auth.service';

@ApiTags('Users') @ApiBearerAuth()
@Controller('users') @UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  findByEmail(@Query('email') email: string) {
    return this.auth.findUserByEmail(email);
  }
}
