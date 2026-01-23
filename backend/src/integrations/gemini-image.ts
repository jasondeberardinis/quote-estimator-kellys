/**
 * Gemini Image Generation Integration
 * Uses Google Gemini API (Nano Banana Pro) for AI image generation
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { getLogger } from '../utils/logger';
import { PatioMaterialType } from '../types';

const logger = getLogger().child({ integration: 'GeminiImage' });

interface GeneratePatioVisualizationParams {
  originalImageBuffer: Buffer;
  patioDescription: string;
  squareFootage?: number;
  materialType: PatioMaterialType;
}

interface VisualizationOutput {
  imageBuffer: Buffer;
  mimeType: string;
  prompt: string;
}

/**
 * Build a detailed prompt for patio visualization
 */
function buildVisualizationPrompt(params: GeneratePatioVisualizationParams): string {
  const { patioDescription, squareFootage, materialType } = params;

  const materialDescriptions: Record<PatioMaterialType, string> = {
    pavers: 'interlocking concrete pavers with a classic herringbone pattern',
    concrete: 'smooth brushed concrete with clean edges and expansion joints',
    brick: 'traditional red clay brick pavers in a running bond pattern',
    'natural-stone': 'natural flagstone with irregular shapes and earth tones',
  };

  const materialDesc = materialDescriptions[materialType] || materialDescriptions.pavers;
  const sizeDesc = squareFootage ? `approximately ${squareFootage} square feet` : 'a medium-sized';

  return `Transform this backyard/lawn photo by adding a beautiful new patio installation.

The patio should be:
- Made of ${materialDesc}
- ${sizeDesc} in size
- ${patioDescription}
- Professionally installed with proper edging
- Integrated naturally with the existing landscape
- Well-proportioned to the space

Keep the existing landscaping, house, and surroundings intact. Only add the patio in a suitable flat area of the yard. Make the visualization photorealistic and professional, as if taken by a landscape photographer showcasing a completed project.`;
}

/**
 * Generate a patio visualization using Gemini API
 */
export async function generatePatioVisualization(
  params: GeneratePatioVisualizationParams
): Promise<VisualizationOutput> {
  const apiKey = process.env['GEMINI_API_KEY'];

  if (!apiKey) {
    throw new GeminiImageError('GEMINI_API_KEY environment variable is not set');
  }

  logger.info('Generating patio visualization', {
    materialType: params.materialType,
    squareFootage: params.squareFootage,
    imageSize: params.originalImageBuffer.length,
  });

  const prompt = buildVisualizationPrompt(params);

  try {
    const genAI = new GoogleGenerativeAI(apiKey);

    // Use Gemini's image generation model (imagen-3.0-generate-002 or similar)
    // Note: The exact model name may vary based on API availability
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash-exp',
      generationConfig: {
        responseModalities: ['image', 'text'],
      } as unknown as Parameters<typeof genAI.getGenerativeModel>[0]['generationConfig'],
    });

    // Convert the original image buffer to base64
    const base64Image = params.originalImageBuffer.toString('base64');
    const imageMimeType = detectMimeType(params.originalImageBuffer);

    // Create the request with the original image and prompt
    const result = await model.generateContent([
      {
        inlineData: {
          mimeType: imageMimeType,
          data: base64Image,
        },
      },
      { text: prompt },
    ]);

    const response = result.response;

    // Extract the generated image from the response
    const generatedImageData = extractImageFromResponse(response);

    if (!generatedImageData) {
      throw new GeminiImageError('No image generated in response');
    }

    logger.info('Patio visualization generated successfully', {
      outputSize: generatedImageData.buffer.length,
      mimeType: generatedImageData.mimeType,
    });

    return {
      imageBuffer: generatedImageData.buffer,
      mimeType: generatedImageData.mimeType,
      prompt,
    };
  } catch (error) {
    if (error instanceof GeminiImageError) {
      throw error;
    }

    logger.error('Failed to generate patio visualization', { error });
    throw new GeminiImageError(
      `Failed to generate visualization: ${(error as Error).message}`,
      error as Error
    );
  }
}

/**
 * Detect MIME type from buffer magic bytes
 */
function detectMimeType(buffer: Buffer): string {
  // Check magic bytes
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) {
    return 'image/gif';
  }
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46
  ) {
    return 'image/webp';
  }

  // Default to JPEG
  return 'image/jpeg';
}

/**
 * Extract image data from Gemini response
 */
function extractImageFromResponse(response: {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        inlineData?: {
          mimeType: string;
          data: string;
        };
        text?: string;
      }>;
    };
  }>;
}): { buffer: Buffer; mimeType: string } | null {
  const candidates = response.candidates;
  if (!candidates || candidates.length === 0) {
    return null;
  }

  const parts = candidates[0]?.content?.parts;
  if (!parts) {
    return null;
  }

  // Find the image part
  for (const part of parts) {
    if (part.inlineData?.data) {
      const buffer = Buffer.from(part.inlineData.data, 'base64');
      return {
        buffer,
        mimeType: part.inlineData.mimeType || 'image/png',
      };
    }
  }

  return null;
}

/**
 * Check if Gemini image generation is available
 */
export function isGeminiImageAvailable(): boolean {
  return !!process.env['GEMINI_API_KEY'];
}

/**
 * Custom error for Gemini image operations
 */
export class GeminiImageError extends Error {
  constructor(
    message: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'GeminiImageError';
  }
}
