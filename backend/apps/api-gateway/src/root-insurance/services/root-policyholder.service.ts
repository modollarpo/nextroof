import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RootPolicyholder } from '../root-insurance.entity';
import { RootPlatformClient } from '../client/root-platform.client';
import { RootInsuranceConfig } from '../config/root-insurance.config';
import { CreatePolicyholderDto } from '../dto/root-insurance.dto';

interface RootPolicyholderResponse {
  policyholder_id: string;
  type: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  email?: string;
  cellphone?: string;
  phone_other?: string;
  date_of_birth?: string;
  gender?: string;
  title?: string;
  id?: { type: string; number: string; country: string };
  address?: any;
  app_data?: any;
  policy_ids?: string[];
  created_at: string;
}

@Injectable()
export class RootPolicyholderService {
  private readonly logger = new Logger(RootPolicyholderService.name);

  constructor(
    @InjectRepository(RootPolicyholder)
    private repo: Repository<RootPolicyholder>,
    private client: RootPlatformClient,
    private config: RootInsuranceConfig,
  ) {}

  async create(agencyId: string, userId: string, dto: CreatePolicyholderDto): Promise<RootPolicyholder> {
    const payload: any = {
      type: dto.type || 'individual',
      first_name: dto.firstName,
      last_name: dto.lastName,
    };

    if (dto.middleName) payload.middle_name = dto.middleName;
    if (dto.title) payload.title = dto.title;
    if (dto.email) payload.email = dto.email;
    if (dto.phone) payload.cellphone = dto.phone;
    if (dto.dateOfBirth) payload.date_of_birth = dto.dateOfBirth;
    if (dto.gender) payload.gender = dto.gender;
    if (dto.idType && dto.idNumber) {
      payload.id = {
        type: dto.idType,
        number: dto.idNumber,
        country: dto.idCountry || 'GB',
      };
    }
    if (dto.address) payload.address = dto.address;
    if (dto.appData) payload.app_data = dto.appData;

    const root = await this.client.post<RootPolicyholderResponse>('/policyholders', payload);

    const entity = this.repo.create({
      agencyId,
      userId,
      rootPolicyholderId: root.policyholder_id,
      type: root.type,
      firstName: root.first_name,
      middleName: root.middle_name,
      lastName: root.last_name,
      email: root.email,
      phone: root.cellphone,
      phoneOther: root.phone_other,
      dateOfBirth: root.date_of_birth,
      gender: root.gender,
      title: root.title,
      idType: root.id?.type,
      idNumber: root.id?.number,
      idCountry: root.id?.country,
      address: root.address,
      appData: root.app_data,
    });

    return this.repo.save(entity);
  }

  async findAll(agencyId: string): Promise<RootPolicyholder[]> {
    return this.repo.find({ where: { agencyId }, order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<RootPolicyholder> {
    return this.repo.findOneByOrFail({ id });
  }

  async findByRootId(rootPolicyholderId: string): Promise<RootPolicyholder | null> {
    return this.repo.findOneBy({ rootPolicyholderId });
  }

  async syncFromRoot(rootPolicyholderId: string): Promise<RootPolicyholderResponse> {
    return this.client.get<RootPolicyholderResponse>(`/policyholders/${rootPolicyholderId}`);
  }
}
