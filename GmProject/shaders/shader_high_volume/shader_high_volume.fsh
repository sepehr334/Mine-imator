#define CPP_SAMPLE_BASE_MIP
#define NUM_CASCADES 3

varying vec2 vTexCoord;

uniform int uVolumeZone;
uniform vec4 uAmbientColor;

uniform int uShadowsEnabled;
uniform vec3 uLightDirection;
uniform vec4 uLightColor;
uniform float uLightStrength;
uniform mat4 uLightMatBiasMVP[NUM_CASCADES];
uniform float uSunNear[NUM_CASCADES];
uniform float uSunFar[NUM_CASCADES];
uniform int uCascadeCount;
uniform sampler2D uDepthBuffer0;
uniform sampler2D uDepthBuffer1;
uniform sampler2D uDepthBuffer2;

#pragma shady: inline(common_util.BLUE_NOISE_SAMPLING_LIB)
#pragma shady: inline(common_volume.VOLUME_LIB)
#pragma shady: inline(common_volume.VOLUME_RAY_LIB)

float readCascade(int index, vec2 coord)
{
	if (index == 0)
		return texture2D(uDepthBuffer0, coord).r;
	else if (index == 1)
		return texture2D(uDepthBuffer1, coord).r;
	else
		return texture2D(uDepthBuffer2, coord).r;
}

float getSunVisibility(vec3 p)
{
	if (uShadowsEnabled == 0)
		return 1.0;
	
	// Use the most detailed cascade that contains the point
	for (int c = 0; c < uCascadeCount; c++)
	{
		vec4 coord = uLightMatBiasMVP[c] * vec4(p, 1.0);
		if (coord.x > 0.0 && coord.y > 0.0 && coord.x < 1.0 && coord.y < 1.0 && coord.z > 0.0 && coord.z < 1.0)
		{
			float bias = (float(c) * 2.5 + 1.0) / max(uSunFar[c] - uSunNear[c], 0.0001);
			return coord.z - bias > readCascade(c, coord.xy) ? 0.0 : 1.0;
		}
	}
	
	return 1.0;
}

// Finds where the ray enters and leaves the shape
vec2 getZoneRange(int zone, vec3 rayDir)
{
	vec3 from = (uVolumeZoneMatrix[zone] * vec4(uCameraPosition, 1.0)).xyz;
	vec3 dir = (uVolumeZoneMatrix[zone] * vec4(rayDir, 0.0)).xyz;
	from /= 8.0;
	dir /= 8.0;
	
	if (uVolumeZoneShape[zone].x > 0.5 && uVolumeZoneShape[zone].x < 1.5)
	{
		float a = dot(dir, dir);
		float b = dot(from, dir);
		float c = dot(from, from) - 1.0;
		float h = b * b - a * c;
		if (h <= 0.0)
			return vec2(1.0, 0.0);
		h = sqrt(h);
		return vec2(-b - h, -b + h) / a;
	}
	
	vec3 safeDir = vec3(
		abs(dir.x) < 0.0000001 ? 0.0000001 : dir.x,
		abs(dir.y) < 0.0000001 ? 0.0000001 : dir.y,
		abs(dir.z) < 0.0000001 ? 0.0000001 : dir.z);
	vec3 t0 = (vec3(-1.0) - from) / safeDir;
	vec3 t1 = (vec3(1.0) - from) / safeDir;
	vec3 tmin = min(t0, t1);
	vec3 tmax = max(t0, t1);
	return vec2(max(max(tmin.x, tmin.y), tmin.z), min(min(tmax.x, tmax.y), tmax.z));
}

// Light reaching a point inside a shape through its own medium
float getZoneLight(int zone, vec3 p)
{
	float stepSize = uVolumeZonePosition[zone].w * 0.2;
	float depth = 0.0;
	
	for (int s = 0; s < 4; s++)
		depth += getZoneDensity(zone, p + uLightDirection * stepSize * (float(s) + 0.6), 2) * stepSize;
	
	// The second part imitates light scattered more than once
	return exp(-depth) * 0.75 + exp(-depth * 0.2) * 0.25;
}

void main()
{
	vec4 ray = getVolumeRay(vTexCoord);
	vec3 rayDir = ray.xyz;
	float rayStart = 0.0;
	float rayEnd = ray.w;
	float jitter = sampleBlueNoise(vTexCoord * uScreenSize).r;
	
	vec3 sunColor = uLightColor.rgb * uLightStrength;
	float sunAngle = dot(rayDir, uLightDirection);
	float phase = getVolumePhase(sunAngle, uVolumeScattering);
	vec3 color = pow(uVolumeColor.rgb, vec3(uGamma));
	vec3 haze = vec3(0.0);
	float front = 1.0;
	float emission = 0.0;
	
	if (uVolumeZone >= 0)
	{
		vec2 range = getZoneRange(uVolumeZone, rayDir);
		rayStart = max(0.0, range.x);
		rayEnd = min(rayEnd, range.y);
		
		if (rayEnd <= rayStart)
		{
			gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
			return;
		}
		
		// Medium of the scene in front of the shape
		float depth = 0.0;
		for (int f = 0; f < 4; f++)
			depth += getSceneDensity(uCameraPosition + rayDir * rayStart * (float(f) + 0.5) * 0.25, 0) * rayStart * 0.25;
		
		front = exp(-depth);
		haze = color * (uAmbientColor.rgb + sunColor * phase * 0.5) * (1.0 - front);
		
		color = pow(uVolumeZoneColor[uVolumeZone].rgb, vec3(uGamma));
		phase = mix(1.0, phase, 0.5);
		emission = uVolumeZoneShape[uVolumeZone].w;
	}
	
	float transmittance = 1.0;
	vec3 scatter = vec3(0.0);
	float previous = rayStart;
	
	for (int i = 0; i < uVolumeSteps; i++)
	{
		// The scene gets shorter steps near the camera
		float part = (float(i) + 1.0) / float(uVolumeSteps);
		if (uVolumeZone < 0)
			part = part * (0.25 + 0.75 * part);
		
		float next = mix(rayStart, rayEnd, part);
		float size = next - previous;
		vec3 p = uCameraPosition + rayDir * (previous + size * jitter);
		previous = next;
		
		float density;
		if (uVolumeZone >= 0)
			density = getZoneDensity(uVolumeZone, p, 4);
		else
			density = getSceneDensity(p, 3);
		
		if (density > 0.0000001)
		{
			float stepTransmittance = exp(-density * size);
			vec3 light = uAmbientColor.rgb;
			
			if (uLightStrength > 0.0)
			{
				float visibility = getSunVisibility(p);
				if (visibility > 0.0 && uVolumeZone >= 0)
					visibility *= getZoneLight(uVolumeZone, p);
				light += sunColor * phase * visibility;
			}
			
			light += vec3(emission);
			scatter += transmittance * (1.0 - stepTransmittance) * light * color;
			transmittance *= stepTransmittance;
			
			if (transmittance < 0.005)
				break;
		}
	}
	
	gl_FragColor = vec4(scatter * front + haze * (1.0 - transmittance), transmittance);
}
