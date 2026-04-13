import axios, { AxiosInstance } from 'axios';
import { Types } from 'mongoose';
import { Space } from '../models/Space';
import { Page } from '../models/Page';
// Assuming Attachment model is created as part of the missing components step
// import { Attachment } from '../models/Attachment';

export interface ImportConfig {
  baseUrl: string;
  email: string;
  apiToken: string;
  userId: string | Types.ObjectId; // Local user running the import
}

export class ConfluenceImportService {
  private client: AxiosInstance;
  private userId: Types.ObjectId;

  constructor(config: ImportConfig) {
    this.client = axios.create({
      baseURL: config.baseUrl,
      auth: {
        username: config.email,
        password: config.apiToken,
      },
      headers: {
        'Accept': 'application/json',
      },
    });
    this.userId = new Types.ObjectId(config.userId);
  }

  /**
   * Fetch all spaces from Confluence with pagination
   */
  async fetchSpaces(start = 0, limit = 50): Promise<any[]> {
    const response = await this.client.get(`/rest/api/space`, {
      params: { start, limit },
    });
    return response.data.results || [];
  }

  /**
   * Fetch root pages for a given space from Confluence
   */
  async fetchPages(spaceKey: string, start = 0, limit = 50): Promise<any[]> {
    const response = await this.client.get(`/rest/api/content`, {
      params: {
        spaceKey,
        type: 'page',
        expand: 'body.storage,version',
        start,
        limit,
      },
    });
    return response.data.results || [];
  }

  /**
   * Recursively fetch children of a specific page
   */
  async fetchPageChildren(pageId: string, start = 0, limit = 50): Promise<any[]> {
    const response = await this.client.get(`/rest/api/content/${pageId}/child/page`, {
      params: {
        expand: 'body.storage,version',
        start,
        limit,
      },
    });
    return response.data.results || [];
  }

  /**
   * Fetch attachments for a specific page
   */
  async fetchAttachments(pageId: string, start = 0, limit = 50): Promise<any[]> {
    const response = await this.client.get(`/rest/api/content/${pageId}/child/attachment`, {
      params: { start, limit },
    });
    return response.data.results || [];
  }

  /**
   * Main entry function: Imports a whole space by its key
   */
  async importSpace(spaceKey: string): Promise<any> {
    console.log(`Starting import for space: ${spaceKey}`);

    // 1. Fetch space details (just picking first matching result for key)
    const spaces = await this.client.get(`/rest/api/space/${spaceKey}`);
    const spaceData = spaces.data;

    // 2. Transform & Upsert Space into local DB
    const localSpace = await Space.findOneAndUpdate(
      { externalId: spaceData.id }, // Note: Requires adding `externalId` to Space schema
      {
        $set: {
          name: spaceData.name,
          key: spaceData.key,
          description: spaceData.description?.plain?.value || '',
          createdBy: this.userId,
        },
      },
      { upsert: true, new: true }
    );

    // 3. Process root pages in batches to save memory
    let start = 0;
    const limit = 50;
    let hasMorePages = true;

    while (hasMorePages) {
      // Just fetching pages with depth=root for hierarchy reconstruction
      const response = await this.client.get(`/rest/api/space/${spaceKey}/content`, {
        params: { depth: 'root', type: 'page', expand: 'body.storage,version', start, limit },
      });

      const rootPages = response.data.results || [];
      if (rootPages.length === 0) break;

      for (const page of rootPages) {
        // DFS approach to reconstruct hierarchy
        await this.processPageNode(page, localSpace._id, null, '/', 0);
      }

      start += limit;
      hasMorePages = rootPages.length === limit; // basic pagination check
    }

    console.log(`Finished import for space: ${spaceKey}`);
    return localSpace;
  }

  /**
   * Process a single page, calculate materialized paths, upsert, and recursively fetch children
   */
  private async processPageNode(
    confluencePage: any,
    localSpaceId: Types.ObjectId,
    localParentId: Types.ObjectId | null,
    currentPath: string,
    currentDepth: number
  ) {
    // 1. Transform & Upsert Page Data
    const pageUpdateDoc = {
      updateOne: {
        filter: { externalId: confluencePage.id }, // Note: Requires adding `externalId` to Page schema
        update: {
          $set: {
            title: confluencePage.title,
            content: confluencePage.body?.storage?.value || '',
            space: localSpaceId,
            parentPage: localParentId,
            path: currentPath,
            depth: currentDepth,
            version: confluencePage.version?.number || 1,
            createdBy: this.userId,
          },
        },
        upsert: true,
      },
    };

    // BulkWrite is technically overkill for a single record, but using it as requested:
    // With DFS to evaluate _id for the child nodes, we must write the parent first.
    await Page.bulkWrite([pageUpdateDoc]);

    // Retrieve the generated Page `_id` to pass as parent array bounds
    const localPage = await Page.findOne({ externalId: confluencePage.id })
      .select('_id')
      .lean();

    if (!localPage) return;

    // The new path for the children will append this node's _id
    const childPath = `${currentPath}${localPage._id.toString()}/`;
    const childDepth = currentDepth + 1;

    // 2. Fetch and Upsert Attachments for this page (Pagination handle inside)
    await this.processAttachments(confluencePage.id, localPage._id);

    // 3. Traverse Children (Depth-first traversal with pagination)
    let childStart = 0;
    const childLimit = 50;
    let hasMoreChildren = true;

    while (hasMoreChildren) {
      const children = await this.fetchPageChildren(confluencePage.id, childStart, childLimit);
      if (children.length === 0) break;

      for (const child of children) {
        await this.processPageNode(child, localSpaceId, localPage._id, childPath, childDepth);
      }

      childStart += childLimit;
      hasMoreChildren = children.length === childLimit;
    }
  }

  /**
   * Process and upsert attachments in batches, transforming them
   */
  private async processAttachments(confluencePageId: string, localPageId: Types.ObjectId) {
    let start = 0;
    const limit = 50;
    let hasMore = true;

    const attachmentWrites = [];

    while (hasMore) {
      const attachments = await this.fetchAttachments(confluencePageId, start, limit);
      if (attachments.length === 0) break;

      for (const attachment of attachments) {
        const urlToDownload = `${this.client.defaults.baseURL}${attachment._links?.download}`;
        // In a real app, you would download the bytes and upload to S3 here.
        // We simulate the data mapping portion.

        attachmentWrites.push({
          updateOne: {
            filter: { externalId: attachment.id },
            update: {
              $set: {
                pageId: localPageId,
                fileName: attachment.title,
                url: urlToDownload,
                uploadedBy: this.userId,
              },
            },
            upsert: true,
          },
        });
      }

      start += limit;
      hasMore = attachments.length === limit;
    }

    if (attachmentWrites.length > 0) {
      // Missing 'Attachment' model import, executing abstractly
      // await Attachment.bulkWrite(attachmentWrites);
      console.log(`Prepared ${attachmentWrites.length} attachments for page ${localPageId}.`);
    }
  }
}
