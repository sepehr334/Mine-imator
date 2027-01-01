#define CPP_SAMPLE_BASE_MIP

varying vec2 vTexCoord;

uniform int uLightSpot;
uniform int uShadowsEnabled;
uniform vec3 uLightPosition;
uniform vec3 uLightDirection;
uniform float uLightAngle;
uniform vec4 uLightColor;
uniform float uLightStrength;
uniform float uLightNear;
uniform float uLightFar;
uniform float uLightFadeSize;
uniform int uLightRealisticFalloff;
uniform float uLightSpotSharpness;
uniform mat4 uLightMatrix;
uniform mat4 uShadowMatrix;
uniform vec3 uShadowPosition;
uniform sampler2D uShadowBuffer;

uniform int uLightTextureEnabled;
uniform sampler2D uLightTexture;
uniform vec4 uLightTextureTransform;

#pragma shady: inline(common_constants.MATH)
#pragma shady: inline(common_util.BLUE_NOISE_SAMPLING_LIB)
#pragma shady: inline(common_volume.VOLUME_LIB)
#pragma shady: inline(common_volume.VOLUME_RAY_LIB)
#pragma shady: inline(common_light_texture.LIGHT_TEXTURE_LIB)

float getFalloff(float lightDistance)
{
	if (uLightRealisticFalloff > 0)
	{
		float ratio = lightDistance / max(uLightFar, 0.0001);
		float ratio2 = ratio * ratio;
		float window = clamp(1.0 - ratio2 * ratio2, 0.0, 1.0);
		return window * window * 256.0 / (lightDistance * lightDistance + 256.0);
	}
	
	return 1.0 - clamp((lightDistance - uLightFar * (1.0 - uLightFadeSize)) / max(uLightFar * uLightFadeSize, 0.0001), 0.0, 1.0);
}

// Position in the six faces of the shadow map, in the order X+, X-, Y+, Y-, Z+, Z-
vec2 getPointCoord(vec3 dir)
{
	vec3 size = abs(dir);
	vec3 look;
	vec2 low;
	
	if (size.z >= size.x && size.z >= size.y)
	{
		look = vec3(0.0, -0.0001, dir.z >= 0.0 ? 1.0 : -1.0);
		low = vec2(dir.z >= 0.0 ? 1.0 / 3.0 : 2.0 / 3.0, 0.5);
	}
	else if (size.x >= size.y)
	{
		look = vec3(dir.x >= 0.0 ? 1.0 : -1.0, 0.0, 0.0);
		low = vec2(dir.x >= 0.0 ? 0.0 : 1.0 / 3.0, 0.0);
	}
	else
	{
		look = vec3(0.0, dir.y >= 0.0 ? 1.0 : -1.0, 0.0);
		low = dir.y >= 0.0 ? vec2(2.0 / 3.0, 0.0) : vec2(0.0, 0.5);
	}
	
	look = normalize(look);
	vec3 up = normalize(vec3(-look.z * look.x, -look.z * look.y, 1.0 - look.z * look.z));
	vec3 side = vec3(up.y * look.z - look.y * up.z, up.z * look.x - look.z * up.x, up.x * look.y - look.x * up.y);
	vec3 onFace = dir / dot(dir, look);
	vec2 coord = vec2((dot(onFace, side) + 1.0) * 0.5, (1.0 - dot(onFace, up)) * 0.5);
	coord = clamp(coord, vec2(0.002), vec2(0.998));
	return coord * vec2(1.0 / 3.0, 0.5) + low;
}

vec3 getLight(vec3 p)
{
	float lightDistance = distance(p, uLightPosition);
	vec3 light = vec3(getFalloff(lightDistance));
	if (light.r <= 0.0)
		return vec3(0.0);
	
	if (uLightSpot > 0)
	{
		vec4 screen = uLightMatrix * vec4(p, 1.0);
		if (screen.w <= 0.0 || screen.z <= 0.001)
			return vec3(0.0);
		
		vec2 coord = (vec2(screen.x, -screen.y) / screen.z + vec2(1.0)) * 0.5;
		light *= 1.0 - clamp((distance(coord, vec2(0.5)) - 0.5 * uLightSpotSharpness) / (0.5 * max(0.01, 1.0 - uLightSpotSharpness)), 0.0, 1.0);
		if (light.r <= 0.0)
			return vec3(0.0);
		
		if (uLightTextureEnabled > 0)
			light *= getLightTexture(coord);
	}
	
	if (uShadowsEnabled > 0)
	{
		float fragDepth, mapDepth;
		
		if (uLightSpot > 0)
		{
			vec4 shadow = uShadowMatrix * vec4(p, 1.0);
			fragDepth = min(shadow.z, uLightFar);
			mapDepth = texture2D(uShadowBuffer, (vec2(shadow.x, -shadow.y) / max(shadow.z, 0.0001) + vec2(1.0)) * 0.5).r;
		}
		else
		{
			vec3 toPoint = p - uShadowPosition;
			fragDepth = length(toPoint);
			mapDepth = texture2D(uShadowBuffer, getPointCoord(toPoint / max(fragDepth, 0.0001))).r;
		}
		
		if (fragDepth - 1.0 > uLightNear + mapDepth * (uLightFar - uLightNear))
			return vec3(0.0);
	}
	
	return light;
}

// Keeps only the part of the ray inside the cone of a spot light
vec2 clipToCone(vec3 rayDir, vec2 range)
{
	float cosAngle = cos(uLightAngle);
	float cos2 = cosAngle * cosAngle;
	vec3 from = uCameraPosition - uLightPosition;
	float dv = dot(rayDir, uLightDirection);
	float ov = dot(from, uLightDirection);
	float a = dv * dv - cos2;
	float b = dv * ov - dot(rayDir, from) * cos2;
	float c = ov * ov - dot(from, from) * cos2;
	
	if (abs(a) < 0.00001)
		return range;
	
	float h = b * b - a * c;
	if (a < 0.0)
	{
		if (h <= 0.0)
			return vec2(1.0, 0.0);
		h = sqrt(h);
		vec2 cone = vec2((-b + h) / a, (-b - h) / a);
		if (ov + dv * (cone.x + cone.y) * 0.5 <= 0.0)
			return vec2(1.0, 0.0);
		return vec2(max(range.x, cone.x), min(range.y, cone.y));
	}
	
	// Almost parallel to the cone, only one side is in front of the light
	h = sqrt(max(h, 0.0));
	if (dv > 0.0)
		return vec2(max(range.x, (-b + h) / a), range.y);
	return vec2(range.x, min(range.y, (-b - h) / a));
}

void main()
{
	vec4 ray = getVolumeRay(vTexCoord);
	vec3 rayDir = ray.xyz;
	gl_FragColor = vec4(0.0);
	
	// Part of the ray within the range of the light
	float closest = dot(uLightPosition - uCameraPosition, rayDir);
	vec3 offset = uCameraPosition + rayDir * closest - uLightPosition;
	float away2 = dot(offset, offset);
	float h = uLightFar * uLightFar - away2;
	if (h <= 0.0)
		return;
	
	h = sqrt(h);
	vec2 range = vec2(max(0.0, closest - h), min(ray.w, closest + h));
	if (uLightSpot > 0)
		range = clipToCone(rayDir, range);
	if (range.y <= range.x)
		return;
	
	float jitter = sampleBlueNoise(vTexCoord * uScreenSize).r;
	vec3 sceneColor = pow(uVolumeColor.rgb, vec3(uGamma));
	
	// Medium between the camera and the light
	float depth = 0.0;
	for (int f = 0; f < 6; f++)
	{
		vec3 p = uCameraPosition + rayDir * range.x * (float(f) + 0.5) / 6.0;
		float density = getSceneDensity(p, 0);
		for (int z = 0; z < uVolumeZones; z++)
			density += getZoneDensity(z, p, 0);
		depth += density * range.x / 6.0;
	}
	float transmittance = exp(-depth);
	
	// Spread the steps by their angle from the light, which is brightest up close
	float away = max(sqrt(away2), 4.0);
	float angleFrom = atan(range.x - closest, away);
	float angleTo = atan(range.y - closest, away);
	float previous = range.x;
	vec3 scatter = vec3(0.0);
	
	for (int i = 0; i < uVolumeSteps; i++)
	{
		float next = closest + away * tan(mix(angleFrom, angleTo, (float(i) + 1.0) / float(uVolumeSteps)));
		float size = next - previous;
		vec3 pos = uCameraPosition + rayDir * (previous + size * jitter);
		previous = next;
		
		float total = getSceneDensity(pos, 3);
		vec3 medium = sceneColor * total;
		for (int n = 0; n < uVolumeZones; n++)
		{
			float amount = getZoneDensity(n, pos, 3);
			total += amount;
			medium += pow(uVolumeZoneColor[n].rgb, vec3(uGamma)) * amount;
		}
		
		if (total > 0.0000001)
		{
			float stepTransmittance = exp(-total * size);
			vec3 light = getLight(pos);
			if (light.r + light.g + light.b > 0.0)
			{
				vec3 lightDir = normalize(uLightPosition - pos);
				float phase = getVolumePhase(dot(rayDir, lightDir), uVolumeScattering * 0.7);
				scatter += transmittance * (1.0 - stepTransmittance) * light * phase * medium / total;
			}
			transmittance *= stepTransmittance;
			
			if (transmittance < 0.005)
				break;
		}
	}
	
	gl_FragColor = vec4(scatter * uLightColor.rgb * uLightStrength, 0.0);
}
