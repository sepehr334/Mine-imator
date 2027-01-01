#pragma shady: skip_compilation
void main() {}

#region VOLUME_LIB
#pragma shady: macro_begin VOLUME_LIB

#define VOLUME_ZONES 8

// Medium covering the whole scene
uniform float uVolumeDensity;
uniform vec4 uVolumeColor;
uniform vec2 uVolumeHeight;
uniform vec2 uVolumeNoise;
uniform vec3 uVolumeOffset;
uniform float uVolumeTime;
uniform float uVolumeScattering;
uniform float uVolumeDistance;
uniform int uVolumeSteps;

// Shapes filled with a medium
uniform int uVolumeZones;
uniform mat4 uVolumeZoneMatrix[VOLUME_ZONES];
uniform vec4 uVolumeZoneShape[VOLUME_ZONES];
uniform vec4 uVolumeZoneNoise[VOLUME_ZONES];
uniform vec4 uVolumeZonePosition[VOLUME_ZONES];
uniform vec4 uVolumeZoneColor[VOLUME_ZONES];

uniform vec3 uCameraPosition;
uniform mat4 uViewMatrixInv;
uniform float uGamma;

float volumeHash(vec3 p)
{
	p = fract(p * 0.1031);
	p += vec3(dot(p, p.zyx + vec3(31.32)));
	return fract((p.x + p.y) * p.z);
}

float volumeValueNoise(vec3 p)
{
	vec3 cell = floor(p);
	vec3 f = fract(p);
	f = f * f * (vec3(3.0) - 2.0 * f);
	
	float bottom = mix(
		mix(volumeHash(cell), volumeHash(cell + vec3(1.0, 0.0, 0.0)), f.x),
		mix(volumeHash(cell + vec3(0.0, 1.0, 0.0)), volumeHash(cell + vec3(1.0, 1.0, 0.0)), f.x), f.y);
	float top = mix(
		mix(volumeHash(cell + vec3(0.0, 0.0, 1.0)), volumeHash(cell + vec3(1.0, 0.0, 1.0)), f.x),
		mix(volumeHash(cell + vec3(0.0, 1.0, 1.0)), volumeHash(cell + vec3(1.0, 1.0, 1.0)), f.x), f.y);
	return mix(bottom, top, f.z);
}

// The drift moves small details relative to the large ones
float volumeNoise(vec3 p, vec3 drift, int octaves)
{
	float total = 0.0;
	float weight = 0.0;
	float amplitude = 0.5;
	
	for (int o = 0; o < octaves; o++)
	{
		total += volumeValueNoise(p) * amplitude;
		weight += amplitude;
		amplitude *= 0.5;
		p = p * 2.03 + vec3(17.1, 9.2, 5.7) - drift;
	}
	
	return total / max(weight, 0.0001);
}

float getSceneDensity(vec3 p, int octaves)
{
	float density = uVolumeDensity;
	
	if (uVolumeHeight.y > 0.0)
		density *= exp(-max(0.0, p.z - uVolumeHeight.x) / uVolumeHeight.y);
	
	if (octaves > 0 && uVolumeNoise.x > 0.0 && density > 0.0000001)
	{
		float noise = volumeNoise((p - uVolumeOffset) / uVolumeNoise.y + vec3(511.3), vec3(0.0, 0.0, uVolumeTime * 0.05), octaves);
		density *= mix(1.0, smoothstep(0.3, 0.7, noise) * 1.8, uVolumeNoise.x);
	}
	
	return density;
}

float getZoneDensity(int zone, vec3 p, int octaves)
{
	vec4 shape = uVolumeZoneShape[zone];
	vec4 settings = uVolumeZoneNoise[zone];
	vec3 local = (uVolumeZoneMatrix[zone] * vec4(p, 1.0)).xyz;
	local /= 8.0;
	
	// Distance from the center, one is the surface
	float dis;
	if (shape.x < 0.5)
		dis = max(max(abs(local.x), abs(local.y)), abs(local.z));
	else if (shape.x < 1.5)
		dis = length(local);
	else if (shape.x < 2.5)
		dis = max(length(local.xy), abs(local.z));
	else
		dis = max(length(local.xy) / max(0.001, (1.0 - local.z) * 0.5), abs(local.z));
	
	float density = 1.0 - smoothstep(1.0 - max(shape.y, 0.001), 1.0, dis);
	if (density <= 0.0)
		return 0.0;
	
	if (octaves > 0 && settings.x > 0.0)
	{
		float travel = uVolumeTime * settings.z / settings.y;
		vec3 coord = (p - uVolumeZonePosition[zone].xyz) / settings.y + vec3(settings.w + 511.3);
		coord.z -= travel;
		float noise = volumeNoise(coord, vec3(travel * 0.3, travel * 0.2, travel * 0.6), octaves);
		density = clamp((density - settings.x * (1.0 - noise) * 1.5) * (1.0 + 2.0 * settings.x), 0.0, 1.0);
	}
	
	return density * shape.z;
}

// Henyey-Greenstein, scaled so that an even medium returns one
float getVolumePhase(float cosAngle, float scattering)
{
	float g2 = scattering * scattering;
	return (1.0 - g2) / pow(max(0.0001, 1.0 + g2 - 2.0 * scattering * cosAngle), 1.5);
}

#pragma shady: macro_end
#endregion

#region VOLUME_RAY_LIB
#pragma shady: macro_begin VOLUME_RAY_LIB

uniform sampler2D uDepthBuffer;
uniform mat4 uProjMatrixInv;
uniform float uNear;
uniform float uFar;
uniform vec2 uScreenSize;

// Returns the direction of the view ray and its length up to the scene
vec4 getVolumeRay(vec2 coord)
{
	vec4 target = uProjMatrixInv * vec4(coord.x * 2.0 - 1.0, 1.0 - coord.y * 2.0, 1.0, 1.0);
	vec3 viewDir = target.xyz / target.w;
	viewDir /= max(0.0001, abs(viewDir.z));
	
	vec3 worldDir = (uViewMatrixInv * vec4(viewDir, 0.0)).xyz;
	float scale = length(worldDir);
	
	float depth = texture2D(uDepthBuffer, coord).r;
	float end = depth >= 1.0 ? uVolumeDistance : min(uVolumeDistance, (uNear + depth * (uFar - uNear)) * scale);
	return vec4(worldDir / scale, end);
}

#pragma shady: macro_end
#endregion
