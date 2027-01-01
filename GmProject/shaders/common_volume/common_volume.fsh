#pragma shady: skip_compilation
void main() {}

#region VOLUME_LIB
#pragma shady: macro_begin VOLUME_LIB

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
