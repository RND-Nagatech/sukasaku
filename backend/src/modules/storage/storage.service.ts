import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class StorageService {
  constructor(private readonly config: ConfigService) {}

  private getUploadDir() {
    return resolve(process.cwd(), this.config.get<string>('UPLOAD_DIR', './uploads'));
  }

  async ensureUploadDir() {
    await fs.mkdir(this.getUploadDir(), { recursive: true });
  }

  async saveFile(file: Express.Multer.File) {
    await this.ensureUploadDir();
    const ext = (file.originalname.split('.').pop() || 'bin').toLowerCase();
    const filenameStored = `${uuidv4()}.${ext}`;
    const storagePath = join(this.getUploadDir(), filenameStored);
    await fs.writeFile(storagePath, file.buffer);
    const checksum = createHash('sha256').update(file.buffer).digest('hex');
    return { filenameStored, storagePath, checksum };
  }

  async readFile(storagePath: string) {
    return fs.readFile(storagePath);
  }

  async deleteFile(storagePath: string) {
    try {
      await fs.unlink(storagePath);
    } catch {
      // ignore if already removed
    }
  }
}
