const assetBase = new URL('./assets/studio-free/design/', import.meta.url);

export const designSources = {
  "kitbitz": {
    "name": "Kitbitz",
    "license": "CC0 1.0",
    "url": "https://github.com/CaptExcellent/kits-library-assets",
    "revision": "c67532ddf21cef61827de203344282cc9c2cecae"
  },
  "material-patterns": {
    "name": "Material Icon Patterns",
    "license": "MIT",
    "url": "https://github.com/jon-lehman/material-icon-patterns",
    "revision": "a6cbbbf2dac6aeb7803eb690b1bc710537858d62"
  }
};

export const designAssets = [
 {"id": "apple-tree", "name": "Cây táo", "category": "2d", "pack": "kitbitz", "sourcePath": "kits/nature-kit/AppleTree-Wood-V-M-Green600@2x.png"},
 {"id": "pink-flower", "name": "Hoa hồng phấn", "category": "2d", "pack": "kitbitz", "sourcePath": "kits/nature-kit/FlowerBasic-Organic-V-S-Pink500@2x.png"},
 {"id": "bush", "name": "Bụi cây xanh", "category": "2d", "pack": "kitbitz", "sourcePath": "kits/nature-kit/Bush 02.png"},
 {"id": "mountain", "name": "Núi minh họa", "category": "banner", "pack": "kitbitz", "sourcePath": "kits/nature-kit/Mountain 1.png"},
 {"id": "cloud", "name": "Mây trắng", "category": "banner", "pack": "kitbitz", "sourcePath": "kits/nature-kit/CloudBasic-Water-H-M-SlateWhite@2x.png"},
 {"id": "building", "name": "Tòa nhà", "category": "poster", "pack": "kitbitz", "sourcePath": "kits/city-kit/Building 04@2x.png"},
 {"id": "city-building", "name": "Kiến trúc thành phố", "category": "banner", "pack": "kitbitz", "sourcePath": "kits/city-kit/Building 08@2x.png"},
 {"id": "planter", "name": "Chậu cây đường phố", "category": "2d", "pack": "kitbitz", "sourcePath": "kits/city-kit/Planter@2x.png"},
 {"id": "armchair", "name": "Ghế bành xanh", "category": "poster", "pack": "kitbitz", "sourcePath": "kits/interior-kit/ArmchairFront-Textile-V-M-Teal500@2x.png"},
 {"id": "lamp", "name": "Đèn treo xanh", "category": "poster", "pack": "kitbitz", "sourcePath": "kits/interior-kit/Hanglamp teal@2x.png"},
 {"id": "holiday-tree", "name": "Cây thông lễ hội", "category": "poster", "pack": "kitbitz", "sourcePath": "kits/winter-kit/Christmas tree inside.png"},
 {"id": "snowman", "name": "Người tuyết", "category": "banner", "pack": "kitbitz", "sourcePath": "kits/winter-kit/Snowman.png"},
 {"id": "snowy-mountain", "name": "Dãy núi tuyết", "category": "banner", "pack": "kitbitz", "sourcePath": "kits/winter-kit/Snowy mountain 1.png"},
 {"id": "snowballs", "name": "Cụm tuyết", "category": "2d", "pack": "kitbitz", "sourcePath": "kits/winter-kit/Snowballs.png"},
 {"id": "finance", "name": "Họa tiết thương mại", "category": "poster", "pack": "material-patterns", "sourcePath": "Individual Patterns/FinanceAndCommerce-Pattern.png"},
 {"id": "logistics", "name": "Họa tiết giao vận", "category": "banner", "pack": "material-patterns", "sourcePath": "Individual Patterns/Logistics-Pattern.png"},
 {"id": "social", "name": "Họa tiết mạng xã hội", "category": "poster", "pack": "material-patterns", "sourcePath": "Individual Patterns/Social-Pattern.png"},
 {"id": "tech", "name": "Họa tiết công nghệ", "category": "banner", "pack": "material-patterns", "sourcePath": "Individual Patterns/Tech-Pattern.png"},
 {"id": "travel", "name": "Họa tiết du lịch", "category": "banner", "pack": "material-patterns", "sourcePath": "Individual Patterns/Travel-Pattern.png"}
];

export const designAssetUrl = item => new URL(item.pack+'/'+item.id+'.png',assetBase).href;
export const designLicenseUrl = pack => new URL(pack+'/LICENSE.txt',assetBase).href;
export const designOriginalUrl = item => {
 const source=designSources[item.pack];
 return source.url+'/blob/'+source.revision+'/'+item.sourcePath.split('/').map(encodeURIComponent).join('/');
};
