#define CPP_SAMPLE_BASE_MIP

varying vec2 vTexCoord;

uniform sampler2D uVolumeBuffer;
uniform sampler2D uVolumeLightBuffer;
uniform sampler2D uDepthBuffer;
uniform vec2 uScreenSize;
uniform float uFar;
uniform int uVolumeBlur;

void main()
{
	vec4 color = texture2D(gm_BaseTexture, vTexCoord);
	vec4 volume = texture2D(uVolumeBuffer, vTexCoord);
	vec3 light = texture2D(uVolumeLightBuffer, vTexCoord).rgb;
	
	// Smooth the sampling noise without crossing edges
	if (uVolumeBlur > 0)
	{
		float center = texture2D(uDepthBuffer, vTexCoord).r * uFar;
		float weight = 1.0;
		
		for (int x = -2; x <= 2; x++)
		{
			for (int y = -2; y <= 2; y++)
			{
				vec2 coord = vTexCoord + vec2(float(x), float(y)) * 1.5 / uScreenSize;
				float other = texture2D(uDepthBuffer, coord).r * uFar;
				float similar = clamp(1.0 - abs(other - center) / (4.0 + center * 0.04), 0.0, 1.0);
				volume += texture2D(uVolumeBuffer, coord) * similar;
				light += texture2D(uVolumeLightBuffer, coord).rgb * similar;
				weight += similar;
			}
		}
		
		volume /= weight;
		light /= weight;
	}
	
	gl_FragColor = vec4(color.rgb * volume.a + volume.rgb + light, 1.0 - (1.0 - color.a) * volume.a);
}
