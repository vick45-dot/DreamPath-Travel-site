import { sceneForDestination } from './scenes';

/**
 * Real photographs of places. The key is the destination scene name (see sceneForDestination).
 * To change a photo: replace the file in client/public/destinations/ (same name), or edit the entry here.
 * `thumb` is a smaller copy used on cards and in the gallery so pages stay quick. `pos` is the focal point used when a photo is cropped to fit a card or banner.
 */
export const DESTINATION_PHOTOS = {
  nakuru: { src: '/destinations/nakuru.jpg', thumb: '/destinations/nakuru-800.jpg', pos: '50% 62%', alt: 'Pelicans flying over Lake Nakuru, with buffalo grazing on the shore' },
  hellsgate: { src: '/destinations/hellsgate.jpg', thumb: '/destinations/hellsgate-800.jpg', pos: '50% 62%', alt: 'Zebras grazing below the volcanic cliffs of Hell\u2019s Gate' },
  menengai: { src: '/destinations/menengai.jpg', thumb: '/destinations/menengai-800.jpg', pos: '50% 45%', alt: 'Aerial view of Menengai Crater, with its green floor and rocky rim' },
  naivasha: { src: '/destinations/naivasha.jpg', thumb: '/destinations/naivasha-800.jpg', pos: '50% 60%', alt: 'Lake Naivasha with acacia trees and a mountain behind' },
  mara: { src: '/destinations/mara.jpg', thumb: '/destinations/mara-800.jpg', pos: '50% 50%', alt: 'A safari vehicle among a herd of wildebeest in the Maasai Mara' },
  kenya: { src: '/destinations/kenya.jpg', thumb: '/destinations/kenya-800.jpg', pos: '50% 38%', alt: 'The rocky peaks of Mount Kenya above giant lobelia plants' },
  diani: { src: '/destinations/diani.jpg', thumb: '/destinations/diani-800.jpg', pos: '50% 78%', alt: 'A woman walking on white sand beside a palm grove at Diani Beach' },
  lamu: { src: '/destinations/lamu.jpg', thumb: '/destinations/lamu-800.jpg', pos: '50% 45%', alt: 'Sun breaking through clouds over the rooftops of Lamu and the sea' },
};

export const photoForDestination = (name) => DESTINATION_PHOTOS[sceneForDestination(name)] || null;

/**
 * Optional example photos for stays, rides and activities (shown, labelled "Example photo", when a vendor
 * has not uploaded their own). Put a file in client/public/listings/ and add a line like:
 *   van: { src: '/listings/van.jpg', alt: 'A safari van parked on a dirt road' },
 * The keys are: van, coach, room, dorm, camp, safari, hike, bike.
 */
export const EXAMPLE_PHOTOS = {};
