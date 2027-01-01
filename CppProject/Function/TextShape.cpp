#include "Generated/Scripts.hpp"

#include <QChar>
#include <QHash>
#include <QString>
#include <QStringList>
#include <QVector>

#include <algorithm>

namespace CppProject
{
	// Joins Arabic and Persian letters and puts right-to-left text in drawing order, since fonts are drawn letter by letter from left to right.
	namespace
	{
		struct LetterForms
		{
			ushort isolated; // Followed by the final, initial and medial forms
			bool joinsNext;
		};

		const QHash<ushort, LetterForms>& GetLetterForms()
		{
			static const QHash<ushort, LetterForms> forms = {
				{ 0x0622, { 0xFE81, false } }, { 0x0623, { 0xFE83, false } }, { 0x0624, { 0xFE85, false } }, { 0x0625, { 0xFE87, false } },
				{ 0x0626, { 0xFE89, true } }, { 0x0627, { 0xFE8D, false } }, { 0x0628, { 0xFE8F, true } }, { 0x0629, { 0xFE93, false } },
				{ 0x062A, { 0xFE95, true } }, { 0x062B, { 0xFE99, true } }, { 0x062C, { 0xFE9D, true } }, { 0x062D, { 0xFEA1, true } },
				{ 0x062E, { 0xFEA5, true } }, { 0x062F, { 0xFEA9, false } }, { 0x0630, { 0xFEAB, false } }, { 0x0631, { 0xFEAD, false } },
				{ 0x0632, { 0xFEAF, false } }, { 0x0633, { 0xFEB1, true } }, { 0x0634, { 0xFEB5, true } }, { 0x0635, { 0xFEB9, true } },
				{ 0x0636, { 0xFEBD, true } }, { 0x0637, { 0xFEC1, true } }, { 0x0638, { 0xFEC5, true } }, { 0x0639, { 0xFEC9, true } },
				{ 0x063A, { 0xFECD, true } }, { 0x0641, { 0xFED1, true } }, { 0x0642, { 0xFED5, true } }, { 0x0643, { 0xFED9, true } },
				{ 0x0644, { 0xFEDD, true } }, { 0x0645, { 0xFEE1, true } }, { 0x0646, { 0xFEE5, true } }, { 0x0647, { 0xFEE9, true } },
				{ 0x0648, { 0xFEED, false } }, { 0x0649, { 0xFEEF, false } }, { 0x064A, { 0xFEF1, true } },
				{ 0x067E, { 0xFB56, true } }, { 0x0686, { 0xFB7A, true } }, { 0x0698, { 0xFB8A, false } }, { 0x06A9, { 0xFB8E, true } },
				{ 0x06AF, { 0xFB92, true } }, { 0x06C0, { 0xFBA4, false } }, { 0x06CC, { 0xFBFC, true } }
			};
			return forms;
		}

		const ushort TATWEEL = 0x0640;
		const ushort ZERO_WIDTH_NON_JOINER = 0x200C;

		bool IsRightToLeft(QChar ch)
		{
			const QChar::Direction dir = ch.direction();
			return dir == QChar::DirR || dir == QChar::DirAL;
		}

		bool IsMark(QChar ch)
		{
			return ch.direction() == QChar::DirNSM;
		}

		bool JoinsNext(QChar ch)
		{
			return ch.unicode() == TATWEEL || GetLetterForms().value(ch.unicode(), { 0, false }).joinsNext;
		}

		bool JoinsPrevious(QChar ch)
		{
			return ch.unicode() == TATWEEL || GetLetterForms().contains(ch.unicode());
		}

		QString JoinLetters(const QString& line)
		{
			QString result;
			for (int i = 0; i < line.size(); i++)
			{
				const ushort code = line[i].unicode();
				if (code == ZERO_WIDTH_NON_JOINER)
					continue;

				if (!GetLetterForms().contains(code))
				{
					result += line[i];
					continue;
				}

				// Marks don't affect the joining
				int prev = i - 1, next = i + 1;
				while (prev >= 0 && IsMark(line[prev]))
					prev--;
				while (next < line.size() && IsMark(line[next]))
					next++;

				const bool joinPrev = (prev >= 0 && JoinsNext(line[prev]));

				// Lam followed by alef is a single letter
				if (code == 0x0644 && next == i + 1 && next < line.size())
				{
					ushort ligature = 0;
					switch (line[next].unicode())
					{
						case 0x0622: ligature = 0xFEF5; break;
						case 0x0623: ligature = 0xFEF7; break;
						case 0x0625: ligature = 0xFEF9; break;
						case 0x0627: ligature = 0xFEFB; break;
					}

					if (ligature)
					{
						result += QChar(ushort(ligature + (joinPrev ? 1 : 0)));
						i = next;
						continue;
					}
				}

				const LetterForms form = GetLetterForms().value(code);
				const bool joinNext = (form.joinsNext && next < line.size() && JoinsPrevious(line[next]));
				result += QChar(ushort(form.isolated + (joinNext ? (joinPrev ? 3 : 2) : (joinPrev ? 1 : 0))));
			}
			return result;
		}

		QString OrderLine(const QString& line)
		{
			enum Side { NEUTRAL, LEFT, RIGHT };

			// Numbers are always read from left to right
			QVector<Side> sides(line.size());
			Side base = NEUTRAL;
			for (int i = 0; i < line.size(); i++)
			{
				const QChar ch = line[i];
				if (IsRightToLeft(ch))
					sides[i] = RIGHT;
				else if (IsMark(ch))
					sides[i] = (i > 0 ? sides[i - 1] : NEUTRAL);
				else if (ch.isLetterOrNumber())
					sides[i] = LEFT;
				else
					sides[i] = NEUTRAL;

				if (base == NEUTRAL && (sides[i] == RIGHT || ch.isLetter()))
					base = sides[i];
			}

			if (base == NEUTRAL)
				base = LEFT;

			// Spaces and signs follow the text around them
			for (int i = 0; i < line.size();)
			{
				if (sides[i] != NEUTRAL)
				{
					i++;
					continue;
				}

				int end = i;
				while (end < line.size() && sides[end] == NEUTRAL)
					end++;

				const Side before = (i > 0 ? sides[i - 1] : base);
				const Side after = (end < line.size() ? sides[end] : base);
				for (; i < end; i++)
					sides[i] = (before == after ? before : base);
			}

			QStringList runs;
			for (int i = 0; i < line.size();)
			{
				const Side side = sides[i];
				QString run;
				for (; i < line.size() && sides[i] == side; i++)
					run += (side == RIGHT && line[i].hasMirrored() ? line[i].mirroredChar() : line[i]);

				if (side == RIGHT)
					std::reverse(run.begin(), run.end());

				if (base == RIGHT)
					runs.prepend(run);
				else
					runs.append(run);
			}
			return runs.join("");
		}
	}

	BoolType text_has_rtl(StringType text)
	{
		const QString str = text;
		for (const QChar& ch : str)
			if (ch.unicode() >= 0x0590 && IsRightToLeft(ch))
				return true;

		return false;
	}

	StringType text_shape(StringType text)
	{
		if (!text_has_rtl(text))
			return text;

		QStringList lines = QString(text).split('\n');
		for (QString& line : lines)
			line = OrderLine(JoinLetters(line));

		return lines.join("\n");
	}
}
